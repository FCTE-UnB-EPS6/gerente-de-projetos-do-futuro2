/**
 * Contrato da camada de dados. As telas só conhecem esta interface.
 *
 * - `mockApi` guarda tudo no navegador (localStorage). É o modo do GitHub Pages.
 * - `httpApi` fala com a API FastAPI do GPF. Rotas que ainda não existem no backend
 *   estão listadas em `frontend/README.md` (seção "Integração com o backend").
 */
import type { components } from './schema.gen';
import type { AgentProposal, Project, ProjectPhase, Risk, Task } from '../domain/types';

/** Tipos gerados do OpenAPI do backend (`npm run gen:api`). */
export type RiskIn = components['schemas']['RiskIn'];
export type RiskOut = components['schemas']['RiskOut'];

/** Espelha `MetricsIn` de `src/gpf/api/ml_routes.py` (branch feat/ml-riscos-preditivos). */
export interface MetricsIn {
  project_name: string;
  technical_complexity: number;
  scope_changes: number;
  team_turnover_pct: number;
  spi: number;
  cpi: number;
  technical_debt_hours: number;
  risk_narrative: string;
}

/** Espelha `PredictionOut` de `src/gpf/api/ml_routes.py`. */
export interface PredictionOut {
  overrun_probability: number;
  contingency_pct: number;
  semantic_index: number;
  is_anomaly: boolean;
  drivers: { feature: string; weight: number }[];
  proposals: { agent: string; summary: string; rationale: string; status: string }[];
  /** Só no mock: indica que o resultado veio da estimativa local, não do modelo treinado. */
  estimated_locally?: boolean;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatReply {
  content: string;
  /** `local`: respondido pelas regras no navegador; `api`: pelo backend. */
  source: 'local' | 'api';
}

export interface Health {
  status: string;
  version: string;
  mode: 'mock' | 'http';
}

export type TaskPatch = Partial<Pick<Task, 'status' | 'start' | 'end' | 'owner' | 'title'>>;
export type NewTask = Omit<Task, 'id'>;

export interface GpfApi {
  readonly mode: 'mock' | 'http';
  health(): Promise<Health>;
  getProject(): Promise<Project>;
  advancePhase(target: ProjectPhase): Promise<Project>;
  assessRisk(risk: RiskIn): Promise<RiskOut>;
  addRisk(risk: Risk): Promise<Project>;
  listProposals(): Promise<AgentProposal[]>;
  runAgents(): Promise<AgentProposal[]>;
  decideProposal(id: string, reviewer: string, status: 'aprovada' | 'rejeitada'): Promise<AgentProposal>;
  updateTask(id: string, patch: TaskPatch): Promise<Project>;
  addTask(task: NewTask): Promise<Project>;
  predict(metrics: MetricsIn): Promise<PredictionOut>;
  chat(history: ChatMessage[]): Promise<ChatReply>;
  /** Volta aos dados de exemplo. Só faz sentido no mock. */
  reset(): Promise<void>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
