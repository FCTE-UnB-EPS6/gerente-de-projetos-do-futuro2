/**
 * Gerente de projetos digital: responde perguntas sobre o projeto com regras determinísticas
 * sobre os dados do domínio ("determinístico antes de generativo", docs/arquitetura.md).
 * Quando o backend tiver um agente com LLM (`POST /assistant/chat`), a UI usa a resposta dele e
 * cai para estas regras se a rota não existir. O assistente só informa e sugere: não altera dados.
 */
import {
  LEVEL_LABEL,
  allowedTransitions,
  blockedByDependency,
  businessDaysUntil,
  daysBetween,
  isTaskLate,
  phaseLabel,
  progressPct,
  rankRisks,
  riskLevel,
  riskScore,
  risksAbove,
  stageDeviationPct,
  stageExceedsTolerance,
  tasksPastDeadline,
} from '../domain/rules';
import type { AgentProposal, Project, Task } from '../domain/types';

export interface AssistantContext {
  project: Project;
  proposals: AgentProposal[];
  today: string;
}

export const SUGGESTIONS = [
  'Vamos conseguir entregar no prazo?',
  'Quais são os maiores riscos?',
  'O que está atrasado ou bloqueado?',
  'O que devo priorizar hoje?',
  'Como está o orçamento?',
  'Tem decisão esperando por mim?',
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function list(items: string[]): string {
  return items.map((i) => `• ${i}`).join('\n');
}

function taskLine(t: Task): string {
  return `${t.id} ${t.title} (${t.owner}, até ${formatDate(t.end)})`;
}

function deadlineAnswer({ project, today }: AssistantContext): string {
  const days = daysBetween(today, project.deadline);
  const work = businessDaysUntil(today, project.deadline);
  const open = project.tasks.filter((t) => t.status !== 'concluida' && !t.milestone);
  const late = project.tasks.filter((t) => isTaskLate(t, today));
  const past = tasksPastDeadline(project).filter((t) => t.status !== 'concluida');
  const blocked = project.tasks.filter((t) => t.status === 'bloqueada');
  if (days < 0) {
    return `O prazo (${formatDate(project.deadline)}) passou há ${-days} dia(s). Ainda há ${open.length} tarefa(s) abertas.`;
  }
  const parts = [
    `Faltam ${days} dia(s) corridos, ${work} útil(eis), até a entrega em ${formatDate(project.deadline)}. O progresso é de ${progressPct(project.tasks)}% das tarefas e ${open.length} continuam abertas.`,
  ];
  const problems = late.length + past.length + blocked.length;
  if (problems === 0) {
    parts.push('O cronograma cabe no prazo, mas não tem folga: qualquer atraso na cadeia crítica empurra a entrega.');
  } else {
    parts.push('Do jeito que está, o prazo está em risco:');
    const lines: string[] = [];
    if (late.length) lines.push(`${late.length} tarefa(s) já atrasadas`);
    if (blocked.length) lines.push(`${blocked.length} bloqueada(s): ${blocked.map((t) => t.id).join(', ')}`);
    if (past.length) lines.push(`${past.length} terminam depois do prazo: ${past.map((t) => t.id).join(', ')}`);
    parts.push(list(lines));
  }
  const critical = risksAbove(project.risks, 'critico');
  if (critical.length) {
    parts.push(`O risco crítico ${critical.map((r) => r.code).join(', ')} pode, sozinho, comprometer a entrega.`);
  }
  return parts.join('\n\n');
}

function risksAnswer({ project }: AssistantContext): string {
  const top = rankRisks(project.risks).slice(0, 3);
  const noResponse = risksAbove(project.risks, 'alto').filter((r) => !r.response);
  const parts = [
    'Os maiores riscos, por score (probabilidade × impacto):',
    list(top.map((r) => `${r.code} · ${r.description}: score ${riskScore(r)}, ${LEVEL_LABEL[riskLevel(r)]} (${r.owner})`)),
  ];
  if (noResponse.length) {
    parts.push(
      `${noResponse.map((r) => r.code).join(', ')} ainda não têm plano de resposta. O monitor de riscos já propôs definir uma resposta. Você aprova ou rejeita em "Propostas".`,
    );
  }
  return parts.join('\n\n');
}

function lateAnswer({ project, today }: AssistantContext): string {
  const late = project.tasks.filter((t) => isTaskLate(t, today));
  const blocked = project.tasks.filter((t) => t.status === 'bloqueada');
  if (!late.length && !blocked.length) return 'Nada atrasado ou bloqueado agora.';
  const parts: string[] = [];
  if (late.length) parts.push(`Atrasadas:\n${list(late.map(taskLine))}`);
  if (blocked.length) {
    parts.push(
      `Bloqueadas:\n${list(
        blocked.map((t) => {
          const deps = blockedByDependency(t, project.tasks);
          return deps.length ? `${taskLine(t)}, esperando ${deps.map((d) => d.id).join(', ')}` : taskLine(t);
        }),
      )}`,
    );
  }
  return parts.join('\n\n');
}

function priorityAnswer(ctx: AssistantContext): string {
  const { project, proposals, today } = ctx;
  const open = project.tasks
    .filter((t) => t.status !== 'concluida' && !t.milestone && t.start <= today)
    .sort((a, b) => a.end.localeCompare(b.end));
  // Tarefas de que outras dependem vêm primeiro: destravam o resto do cronograma.
  const unblocks = (t: Task) => project.tasks.filter((o) => o.depends_on.includes(t.id) && o.status !== 'concluida').length;
  const ranked = [...open].sort((a, b) => unblocks(b) - unblocks(a) || a.end.localeCompare(b.end)).slice(0, 4);
  const pending = proposals.filter((p) => p.status === 'pendente');
  const parts: string[] = [];
  if (ranked.length) {
    parts.push(
      `Minha sugestão para hoje, por ordem:\n${list(
        ranked.map((t) => {
          const n = unblocks(t);
          return n ? `${taskLine(t)}: destrava ${n} tarefa(s)` : taskLine(t);
        }),
      )}`,
    );
  } else {
    parts.push('Não há tarefas abertas que já deveriam ter começado.');
  }
  if (pending.length) parts.push(`Há ${pending.length} proposta(s) dos agentes esperando sua decisão.`);
  return parts.join('\n\n');
}

function budgetAnswer({ project }: AssistantContext): string {
  const u = project.budget_unit;
  const budget = project.stages.reduce((a, s) => a + s.budget, 0);
  const spent = project.stages.reduce((a, s) => a + s.spent, 0);
  const lines = project.stages.map((s) => {
    const dev = stageDeviationPct(s);
    const flag = stageExceedsTolerance(s) ? ' (em exceção)' : '';
    return `${s.name}: ${s.spent}/${s.budget} ${u}, desvio ${dev > 0 ? '+' : ''}${dev.toFixed(1)}%${flag}`;
  });
  const parts = [`Já foram usadas ${spent} de ${budget} ${u} (${Math.round((spent / budget) * 100)}%).`, list(lines)];
  const exc = project.stages.filter(stageExceedsTolerance);
  if (exc.length) {
    parts.push('Um estágio fora da tolerância sobe a decisão para o nível acima (gestão por exceção). Por isso existe uma proposta de relatório de exceção.');
  }
  return parts.join('\n\n');
}

function proposalsAnswer({ proposals }: AssistantContext): string {
  const pending = proposals.filter((p) => p.status === 'pendente');
  if (!pending.length) return 'Nenhuma proposta esperando decisão. Você pode rodar os agentes de novo na tela de Propostas.';
  return `Há ${pending.length} proposta(s) esperando você:\n${list(pending.map((p) => p.summary))}\n\nElas só valem depois que um revisor identificado aprovar.`;
}

function phaseAnswer({ project }: AssistantContext): string {
  const next = allowedTransitions(project.phase).map(phaseLabel);
  return `O projeto está na fase de ${phaseLabel(project.phase)}.${next.length ? ` Daqui pode ir para: ${next.join(', ')}.` : ''}`;
}

function summaryAnswer(ctx: AssistantContext): string {
  const { project, proposals, today } = ctx;
  const high = risksAbove(project.risks, 'alto').length;
  const exc = project.stages.filter(stageExceedsTolerance).length;
  const pending = proposals.filter((p) => p.status === 'pendente').length;
  const late = project.tasks.filter((t) => isTaskLate(t, today)).length;
  return [
    `${project.name}: fase de ${phaseLabel(project.phase)}, ${progressPct(project.tasks)}% das tarefas concluídas, entrega em ${formatDate(project.deadline)} (${daysBetween(today, project.deadline)} dias).`,
    list([
      `${high} risco(s) alto(s) ou crítico(s)`,
      `${exc} estágio(s) em exceção`,
      `${late} tarefa(s) atrasada(s)`,
      `${pending} proposta(s) esperando decisão`,
    ]),
  ].join('\n\n');
}

function ownerAnswer({ project }: AssistantContext, query: string): string | null {
  const owners = Array.from(new Set(project.tasks.map((t) => t.owner)));
  const hit = owners.filter((o) => normalize(o).split(/[^a-z0-9]+/).some((tok) => tok.length >= 3 && query.includes(tok)));
  if (!hit.length) return null;
  const tasks = project.tasks.filter((t) => hit.includes(t.owner) && t.status !== 'concluida');
  if (!tasks.length) return `${hit.join(', ')} não tem tarefas abertas.`;
  return `Tarefas abertas de ${hit.join(', ')}:\n${list(tasks.map(taskLine))}`;
}

const HELP =
  'Sou o gerente de projetos digital do GPF. Leio o cronograma, os riscos, os estágios e as propostas dos agentes. Posso responder, por exemplo:\n' +
  list(SUGGESTIONS) +
  '\n\nEu sugiro, e quem decide é você.';

/** Responde à última mensagem do usuário. */
export function answer(question: string, ctx: AssistantContext): string {
  const q = normalize(question);
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  const greeting = /^\s*(oi|ola|e ai|bom dia|boa tarde|boa noite)\b[\s!.,?]*$/.test(q);
  if (!q.trim() || greeting || has('ajuda', 'o que voce faz', 'quem e voce', 'o que voce sabe')) return HELP;
  if (has('prazo', 'entreg', 'a tempo', 'quando termina', 'data final', 'cronograma')) return deadlineAnswer(ctx);
  if (has('atras', 'bloque', 'parad', 'travad')) return lateAnswer(ctx);
  if (has('priori', 'hoje', 'proxim', 'o que fazer', 'o que devo', 'foco')) return priorityAnswer(ctx);
  if (has('risco', 'ameaca', 'problema')) return risksAnswer(ctx);
  if (has('orcament', 'custo', 'hora', 'gasto', 'estagio', 'excec', 'toleranc')) return budgetAnswer(ctx);
  if (has('propost', 'decis', 'aprova', 'rejeit', 'pendent')) return proposalsAnswer(ctx);
  if (has('fase', 'ciclo de vida')) return phaseAnswer(ctx);
  const byOwner = ownerAnswer(ctx, q);
  if (byOwner) return byOwner;
  if (has('status', 'resumo', 'como esta', 'situacao', 'panorama', 'visao geral')) return summaryAnswer(ctx);
  return `Ainda não sei responder isso só com regras. Tente perguntar sobre prazo, riscos, atrasos, prioridades, orçamento, propostas ou as tarefas de uma dupla (ex.: "tarefas da D10").\n\n${summaryAnswer(ctx)}`;
}
