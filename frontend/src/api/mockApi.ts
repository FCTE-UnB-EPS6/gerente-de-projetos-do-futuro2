/**
 * Implementação de `GpfApi` que roda só no navegador. Aplica as mesmas regras do backend
 * (portadas em `domain/rules.ts`) e guarda o estado no localStorage.
 */
import { answer } from '../chat/assistant';
import { seedDecidedProposals, seedProject } from '../data/seed';
import {
  decideProposal,
  levelFromScore,
  riskMonitorProposals,
  riskScore,
  transitionError,
  validateRisk,
} from '../domain/rules';
import type { AgentProposal, Project } from '../domain/types';
import { today } from '../today';
import { ApiError, type GpfApi, type MetricsIn, type PredictionOut } from './client';

const STORAGE_KEY = 'gpf:mock:v1';

interface MockState {
  project: Project;
  proposals: AgentProposal[];
  seq: number;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function initialState(): MockState {
  const state: MockState = { project: clone(seedProject), proposals: clone(seedDecidedProposals), seq: 1 };
  runAgentsOn(state);
  return state;
}

function nextId(state: MockState): string {
  state.seq += 1;
  return `P-${String(state.seq).padStart(4, '0')}`;
}

/** Roda o monitor de riscos e só acrescenta propostas novas (pendentes ou já decididas não se repetem). */
function runAgentsOn(state: MockState): void {
  const known = new Set(state.proposals.map((p) => p.summary));
  for (const p of riskMonitorProposals(state.project)) {
    if (known.has(p.summary)) continue;
    state.proposals.push({ ...p, id: nextId(state), created_at: new Date().toISOString() });
  }
}

export interface Storage {
  load(): MockState | null;
  save(state: MockState): void;
  clear(): void;
}

export const browserStorage: Storage = {
  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MockState) : null;
    } catch {
      return null;
    }
  },
  save(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Sem armazenamento (aba privada, cota cheia): segue só em memória.
    }
  },
  clear() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // idem
    }
  },
};

export const memoryStorage = (): Storage => {
  let saved: MockState | null = null;
  return {
    load: () => (saved ? clone(saved) : null),
    save: (s) => {
      saved = clone(s);
    },
    clear: () => {
      saved = null;
    },
  };
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Estimativa transparente para o modo sem backend. NÃO é o modelo treinado da branch
 * `feat/ml-riscos-preditivos`: é uma regressão logística com pesos escolhidos à mão,
 * só para a tela ter um resultado coerente com as entradas.
 */
export function estimatePrediction(m: MetricsIn): PredictionOut {
  const contributions: Record<string, number> = {
    spi: (1 - m.spi) * 4,
    cpi: (1 - m.cpi) * 3,
    scope_changes: m.scope_changes * 0.18,
    technical_complexity: (m.technical_complexity - 5) * 0.22,
    team_turnover_pct: m.team_turnover_pct * 0.03,
    technical_debt_hours: m.technical_debt_hours * 0.004,
  };
  const z = -1.2 + Object.values(contributions).reduce((a, b) => a + b, 0);
  const p = 1 / (1 + Math.exp(-z));
  const total = Object.values(contributions).reduce((a, b) => a + Math.abs(b), 0) || 1;
  const drivers = Object.entries(contributions)
    .map(([feature, c]) => ({ feature, weight: Math.abs(c) / total }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);
  const negative = /(atras|estour|bloque|saiu|sa[ií]da|demiss|conflit|falh|risco)/i;
  const semantic = m.risk_narrative ? clamp((m.risk_narrative.match(new RegExp(negative, 'gi'))?.length ?? 0) / 3, 0, 1) : 0;
  const isAnomaly = m.spi < 0.6 || m.cpi < 0.6 || m.scope_changes > 15;
  const proposals =
    p >= 0.5
      ? [
          {
            agent: 'risco-preditivo',
            summary: `Revisar a reserva de contingência de '${m.project_name}'`,
            rationale: `Probabilidade estimada de estouro de ${(p * 100).toFixed(0)}%, acima do limiar de 50%.`,
            status: 'pendente',
          },
        ]
      : [];
  return {
    overrun_probability: p,
    contingency_pct: Math.round(clamp(p * 25, 0, 40) * 10) / 10,
    semantic_index: semantic,
    is_anomaly: isAnomaly,
    drivers,
    proposals,
    estimated_locally: true,
  };
}

export function createMockApi(storage: Storage = browserStorage): GpfApi {
  let state: MockState = storage.load() ?? initialState();
  const commit = () => storage.save(state);
  commit();

  const project = () => clone(state.project);

  return {
    mode: 'mock',
    async health() {
      return { status: 'ok', version: 'mock', mode: 'mock' };
    },
    async getProject() {
      return project();
    },
    async advancePhase(target) {
      const err = transitionError(state.project, target);
      if (err) throw new ApiError(err, 422);
      state.project.phase = target;
      commit();
      return project();
    },
    async assessRisk(risk) {
      const err = validateRisk({ ...risk, response: risk.response ?? '' });
      if (err) throw new ApiError(err, 422);
      const score = riskScore(risk);
      return { ...risk, response: risk.response ?? '', score, level: levelFromScore(score) };
    },
    async addRisk(risk) {
      const err = validateRisk(risk, state.project.risks);
      if (err) throw new ApiError(err, 422);
      state.project.risks.push({ ...risk });
      commit();
      return project();
    },
    async listProposals() {
      return clone(state.proposals);
    },
    async runAgents() {
      runAgentsOn(state);
      commit();
      return clone(state.proposals);
    },
    async decideProposal(id, reviewer, status) {
      const idx = state.proposals.findIndex((p) => p.id === id);
      const current = state.proposals[idx];
      if (!current) throw new ApiError('proposta não encontrada', 404);
      try {
        state.proposals[idx] = decideProposal(current, reviewer, status);
      } catch (e) {
        throw new ApiError((e as Error).message, 409);
      }
      commit();
      return clone(state.proposals[idx]!);
    },
    async updateTask(id, patch) {
      const task = state.project.tasks.find((t) => t.id === id);
      if (!task) throw new ApiError('tarefa não encontrada', 404);
      const next = { ...task, ...patch };
      if (next.end < next.start) throw new ApiError('a data de fim não pode ser anterior à de início', 422);
      Object.assign(task, next);
      commit();
      return project();
    },
    async addTask(task) {
      if (!task.title.trim()) throw new ApiError('a tarefa precisa de um título', 422);
      if (task.end < task.start) throw new ApiError('a data de fim não pode ser anterior à de início', 422);
      const max = state.project.tasks.reduce((m, t) => Math.max(m, Number(t.id.replace(/\D/g, '')) || 0), 0);
      state.project.tasks.push({ ...task, id: `T${String(max + 1).padStart(2, '0')}` });
      commit();
      return project();
    },
    async predict(metrics) {
      return estimatePrediction(metrics);
    },
    async chat(history) {
      const last = [...history].reverse().find((m) => m.role === 'user');
      return { content: answer(last?.content ?? '', { project: state.project, proposals: state.proposals, today: today() }), source: 'local' };
    },
    async reset() {
      storage.clear();
      state = initialState();
      commit();
    },
  };
}
