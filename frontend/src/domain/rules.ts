/**
 * Regras de GP portadas de `src/gpf/domain` e `src/gpf/agents/risk_monitor.py`.
 * Servem ao modo mock e à pré-visualização imediata na UI. Com a API ligada,
 * o backend continua sendo a fonte da verdade.
 */
import type { AgentProposal, Project, ProjectPhase, Risk, RiskLevel, Stage, Task } from './types';

export const PHASES: { id: ProjectPhase; label: string }[] = [
  { id: 'iniciacao', label: 'Iniciação' },
  { id: 'planejamento', label: 'Planejamento' },
  { id: 'execucao', label: 'Execução' },
  { id: 'monitoramento', label: 'Monitoramento' },
  { id: 'encerramento', label: 'Encerramento' },
];

const TRANSITIONS: Record<ProjectPhase, ProjectPhase[]> = {
  iniciacao: ['planejamento', 'encerramento'],
  planejamento: ['execucao', 'encerramento'],
  execucao: ['monitoramento', 'encerramento'],
  monitoramento: ['execucao', 'planejamento', 'encerramento'],
  encerramento: [],
};

export const LEVEL_LABEL: Record<RiskLevel, string> = {
  baixo: 'baixo',
  medio: 'médio',
  alto: 'alto',
  critico: 'crítico',
};

const LEVEL_ORDER: RiskLevel[] = ['baixo', 'medio', 'alto', 'critico'];

export function phaseLabel(phase: ProjectPhase): string {
  return PHASES.find((p) => p.id === phase)?.label ?? phase;
}

export function allowedTransitions(phase: ProjectPhase): ProjectPhase[] {
  return TRANSITIONS[phase];
}

/** Mesmas validações de `Project.advance_to`. Devolve a mensagem de erro, ou null se a transição vale. */
export function transitionError(project: Pick<Project, 'phase' | 'expected_benefits'>, target: ProjectPhase): string | null {
  if (!TRANSITIONS[project.phase].includes(target)) {
    return `transição inválida: ${project.phase} → ${target}`;
  }
  if (target === 'planejamento' && project.expected_benefits.length === 0) {
    return 'business case sem benefícios esperados: justificativa não demonstrada';
  }
  return null;
}

export function riskScore(risk: Pick<Risk, 'probability' | 'impact'>): number {
  return risk.probability * risk.impact;
}

export function levelFromScore(score: number): RiskLevel {
  if (score >= 20) return 'critico';
  if (score >= 12) return 'alto';
  if (score >= 5) return 'medio';
  return 'baixo';
}

export function riskLevel(risk: Pick<Risk, 'probability' | 'impact'>): RiskLevel {
  return levelFromScore(riskScore(risk));
}

/** Mesmas validações de `Risk.__post_init__`. */
export function validateRisk(risk: Risk, existing: Risk[] = []): string | null {
  if (!risk.code.trim()) return 'code não pode ser vazio';
  for (const [name, value] of [
    ['probability', risk.probability],
    ['impact', risk.impact],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > 5) return `${name} deve estar entre 1 e 5 (recebido: ${value})`;
  }
  if (existing.some((r) => r.code === risk.code)) return `risco ${risk.code} já registrado`;
  return null;
}

/** `RiskRegister.ranked`: do maior para o menor score (ordenação estável). */
export function rankRisks(risks: Risk[]): Risk[] {
  return [...risks].sort((a, b) => riskScore(b) - riskScore(a));
}

/** `RiskRegister.above`: riscos no nível dado ou acima. */
export function risksAbove(risks: Risk[], level: RiskLevel): Risk[] {
  const min = LEVEL_ORDER.indexOf(level);
  return rankRisks(risks).filter((r) => LEVEL_ORDER.indexOf(riskLevel(r)) >= min);
}

export function stageDeviationPct(stage: Stage): number {
  return ((stage.spent - stage.budget) / stage.budget) * 100;
}

export function stageExceedsTolerance(stage: Stage): boolean {
  return stageDeviationPct(stage) > stage.tolerance_pct;
}

function fmt1(n: number): string {
  return n.toFixed(1);
}

/**
 * `RiskMonitorAgent.analyze`: propõe resposta para riscos altos/críticos sem plano e
 * relatório de exceção para estágios fora da tolerância. Textos iguais aos do backend.
 */
export function riskMonitorProposals(project: Project): Omit<AgentProposal, 'id' | 'created_at'>[] {
  const agent = 'monitor-de-riscos';
  const out: Omit<AgentProposal, 'id' | 'created_at'>[] = [];
  for (const risk of risksAbove(project.risks, 'alto')) {
    if (!risk.response) {
      out.push({
        agent,
        summary: `Definir resposta para o risco ${risk.code} (${riskLevel(risk)})`,
        rationale: `Score ${riskScore(risk)} sem plano de resposta. Responsável: ${risk.owner}.`,
        status: 'pendente',
        reviewer: null,
      });
    }
  }
  for (const stage of project.stages.filter(stageExceedsTolerance)) {
    out.push({
      agent,
      summary: `Emitir relatório de exceção para o estágio '${stage.name}'`,
      rationale: `Desvio de ${fmt1(stageDeviationPct(stage))}% acima da tolerância de ${stage.tolerance_pct.toFixed(0)}%.`,
      status: 'pendente',
      reviewer: null,
    });
  }
  return out;
}

/** `AgentProposal.approve/reject`: só decide uma vez e exige revisor identificado. */
export function decideProposal(proposal: AgentProposal, reviewer: string, status: 'aprovada' | 'rejeitada'): AgentProposal {
  if (proposal.status !== 'pendente') throw new Error('proposta já decidida');
  if (!reviewer.trim()) throw new Error('decisão exige um revisor humano identificado');
  return { ...proposal, status, reviewer: reviewer.trim() };
}

// ---------- Prazo e tarefas (cronograma) ----------

const DAY_MS = 86_400_000;

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIsoDate: string): number {
  return Math.round((parseDate(toIsoDate).getTime() - parseDate(fromIso).getTime()) / DAY_MS);
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(parseDate(iso).getTime() + days * DAY_MS));
}

/** Dias úteis (seg–sex) de `from` (exclusivo) até `to` (inclusivo). */
export function businessDaysUntil(fromIso: string, toIsoDate: string): number {
  let count = 0;
  for (let d = addDays(fromIso, 1); d <= toIsoDate; d = addDays(d, 1)) {
    const wd = parseDate(d).getUTCDay();
    if (wd !== 0 && wd !== 6) count += 1;
  }
  return count;
}

export function isTaskLate(task: Task, today: string): boolean {
  return task.status !== 'concluida' && task.end < today;
}

/** Tarefas cuja dependência ainda não foi concluída. */
export function blockedByDependency(task: Task, tasks: Task[]): Task[] {
  return task.depends_on
    .map((id) => tasks.find((t) => t.id === id))
    .filter((t): t is Task => !!t && t.status !== 'concluida');
}

/** Tarefas que terminam depois do prazo do projeto. */
export function tasksPastDeadline(project: Project): Task[] {
  return project.tasks.filter((t) => t.end > project.deadline);
}

export function progressPct(tasks: Task[]): number {
  const relevant = tasks.filter((t) => !t.milestone);
  if (relevant.length === 0) return 0;
  return Math.round((relevant.filter((t) => t.status === 'concluida').length / relevant.length) * 100);
}
