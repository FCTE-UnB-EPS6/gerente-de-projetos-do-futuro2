/**
 * Projeto inicial de exemplo: o próprio gêmeo digital do gerente de projetos
 * (repositório FCTE-UnB-EPS6/gerente-de-projeto-do-futuro), com mais 2 semanas até a entrega.
 * O retrato usa a situação do repositório em 30/11/2026; orçamento em horas de trabalho.
 */
import type { AgentProposal, Project } from '../domain/types';

export const SEED_TODAY = '2026-11-30';

export const seedProject: Project = {
  id: 'gemeo-digital',
  name: 'Gêmeo Digital do Gerente de Projetos',
  sponsor: 'Disciplina EPS6 · FCTE/UnB',
  start: '2026-08-10',
  deadline: '2026-12-14',
  budget_unit: 'h',
  repository: 'https://github.com/FCTE-UnB-EPS6/gerente-de-projeto-do-futuro',
  expected_benefits: [
    'Apoio à decisão do gerente de projetos com simulação (RSQ/DSQ) e análise de riscos',
    'Base integrada (frontend, microsserviços e analytics) reaproveitável pelas próximas turmas',
    'Práticas de DevSecOps aplicadas pelas 10 duplas (D01–D10)',
  ],
  phase: 'monitoramento',
  stages: [
    { name: 'Iniciação e planejamento', budget: 120, spent: 112, tolerance_pct: 10 },
    { name: 'Estágio 1 · MVP integrado', budget: 400, spent: 470, tolerance_pct: 10 },
    { name: 'Estágio 2 · Estabilização e entrega final', budget: 160, spent: 38, tolerance_pct: 10 },
  ],
  risks: [
    {
      code: 'R01',
      description: 'main e develop divergentes impedem uma entrega integrada',
      probability: 4,
      impact: 5,
      owner: 'D10',
      response: '',
    },
    {
      code: 'R02',
      description: 'Duplas D01, D02 e D04 sem entregáveis visíveis a 2 semanas do fim',
      probability: 4,
      impact: 4,
      owner: 'Coordenação das duplas',
      response: '',
    },
    {
      code: 'R03',
      description: 'Achados altos do SAST (#81) sem correção antes da entrega',
      probability: 3,
      impact: 4,
      owner: 'Welyngton',
      response: 'PRs de correção #86–#91 abertos; revisar e fazer merge até 04/12',
    },
    {
      code: 'R04',
      description: 'PRs da D06 acumulados sem revisão',
      probability: 4,
      impact: 3,
      owner: 'D06',
      response: '',
    },
    {
      code: 'R05',
      description: 'Assistente depende do Ollama local (qwen2.5:3b) na apresentação',
      probability: 2,
      impact: 3,
      owner: 'D10',
      response: 'Manter respostas por regras como alternativa offline',
    },
    {
      code: 'R06',
      description: 'Artefatos versionados no código da D05 (__pycache__, .db)',
      probability: 3,
      impact: 2,
      owner: 'D05',
      response: '',
    },
  ],
  tasks: [
    { id: 'T01', title: 'Visão de produto, roadmap e governança', owner: 'D09', status: 'concluida', start: '2026-08-10', end: '2026-09-04', stage: 'Iniciação e planejamento', depends_on: [] },
    { id: 'T02', title: 'Login e cadastro de projetos (develop)', owner: 'D10', status: 'concluida', start: '2026-09-07', end: '2026-10-16', stage: 'Estágio 1 · MVP integrado', depends_on: ['T01'] },
    { id: 'T03', title: 'Riscos P×I e simulação Monte Carlo', owner: 'D10', status: 'concluida', start: '2026-09-21', end: '2026-10-30', stage: 'Estágio 1 · MVP integrado', depends_on: ['T02'] },
    { id: 'T04', title: 'AI Harness (FastAPI + LangChain)', owner: 'D08', status: 'concluida', start: '2026-09-28', end: '2026-11-06', stage: 'Estágio 1 · MVP integrado', depends_on: ['T01'] },
    { id: 'T05', title: 'Dados sintéticos e caso PNCP', owner: 'D03', status: 'concluida', start: '2026-10-05', end: '2026-11-13', stage: 'Estágio 1 · MVP integrado', depends_on: ['T01'] },
    { id: 'T06', title: 'Correção de segredos expostos (Gitleaks #73)', owner: 'D10', status: 'concluida', start: '2026-11-16', end: '2026-11-20', stage: 'Estágio 1 · MVP integrado', depends_on: [] },
    { id: 'T07', title: 'Reconciliar main e develop', owner: 'D10', status: 'em_andamento', start: '2026-11-30', end: '2026-12-03', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: ['T02', 'T03'] },
    { id: 'T08', title: 'Corrigir achados altos do SAST (#81)', owner: 'Welyngton', status: 'em_revisao', start: '2026-11-27', end: '2026-12-04', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: [] },
    { id: 'T09', title: 'Revisar PRs abertos da D06', owner: 'D06', status: 'a_fazer', start: '2026-12-01', end: '2026-12-02', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: [] },
    { id: 'T10', title: 'Tirar código da D05 de docs/ e limpar artefatos', owner: 'D05', status: 'a_fazer', start: '2026-12-01', end: '2026-12-04', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: [] },
    { id: 'T11', title: 'Aprovar ADRs 0002–0007', owner: 'D09', status: 'a_fazer', start: '2026-12-02', end: '2026-12-04', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: [] },
    { id: 'T12', title: 'Entregáveis mínimos das duplas D01, D02 e D04', owner: 'D01 · D02 · D04', status: 'bloqueada', start: '2026-12-01', end: '2026-12-09', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: ['T07'] },
    { id: 'T13', title: 'Integrar o AI Harness ao assistente', owner: 'D08', status: 'a_fazer', start: '2026-12-03', end: '2026-12-08', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: ['T04', 'T07'] },
    { id: 'T14', title: 'Testes ponta a ponta do app integrado', owner: 'D07', status: 'a_fazer', start: '2026-12-07', end: '2026-12-10', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: ['T07', 'T13'] },
    { id: 'T15', title: 'Ensaio da apresentação final', owner: 'Todas as duplas', status: 'a_fazer', start: '2026-12-10', end: '2026-12-11', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: ['T14'] },
    { id: 'T16', title: 'Entrega final (marco G5)', owner: 'Todas as duplas', status: 'a_fazer', start: '2026-12-14', end: '2026-12-14', stage: 'Estágio 2 · Estabilização e entrega final', depends_on: ['T15'], milestone: true },
  ],
};

/** Uma decisão já registrada, para a caixa de decisões não começar sem histórico. */
export const seedDecidedProposals: AgentProposal[] = [
  {
    id: 'P-0001',
    agent: 'monitor-de-riscos',
    summary: 'Definir resposta para o risco R03 (alto)',
    rationale: 'Score 12 sem plano de resposta. Responsável: Welyngton.',
    status: 'aprovada',
    reviewer: 'Welyngton',
    created_at: '2026-11-27T14:00:00-03:00',
  },
];
