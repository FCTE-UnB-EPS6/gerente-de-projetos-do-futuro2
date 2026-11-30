/**
 * Tipos do domínio no frontend. Espelham `src/gpf/domain` e `src/gpf/agents/base.py`
 * (inclusive os valores dos enums), para que a troca do mock pela API FastAPI não mude as telas.
 */

export type ProjectPhase = 'iniciacao' | 'planejamento' | 'execucao' | 'monitoramento' | 'encerramento';

export type RiskLevel = 'baixo' | 'medio' | 'alto' | 'critico';

export type ProposalStatus = 'pendente' | 'aprovada' | 'rejeitada';

export type TaskStatus = 'a_fazer' | 'em_andamento' | 'em_revisao' | 'bloqueada' | 'concluida';

export interface Risk {
  code: string;
  description: string;
  probability: number;
  impact: number;
  owner: string;
  response: string;
}

export interface Stage {
  name: string;
  /** Orçamento do estágio. No projeto de exemplo, em horas de trabalho. */
  budget: number;
  spent: number;
  tolerance_pct: number;
}

export interface Task {
  id: string;
  title: string;
  owner: string;
  status: TaskStatus;
  /** Datas ISO (AAAA-MM-DD), inclusivas. */
  start: string;
  end: string;
  stage: string;
  depends_on: string[];
  milestone?: boolean;
}

export interface AgentProposal {
  id: string;
  agent: string;
  summary: string;
  rationale: string;
  status: ProposalStatus;
  reviewer: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  sponsor: string;
  start: string;
  /** Data de término planejada (AAAA-MM-DD). */
  deadline: string;
  budget_unit: string;
  repository?: string;
  expected_benefits: string[];
  phase: ProjectPhase;
  stages: Stage[];
  risks: Risk[];
  tasks: Task[];
}
