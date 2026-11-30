import { useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../chat/Avatar';
import { ASSISTANT_NAME, useChat } from '../chat/ChatProvider';
import { formatDate, ErrorBox, Loading, PageHead, RiskBadge, TaskBadge } from '../components/ui';
import {
  PHASES,
  allowedTransitions,
  businessDaysUntil,
  daysBetween,
  isTaskLate,
  phaseLabel,
  progressPct,
  rankRisks,
  risksAbove,
  stageExceedsTolerance,
} from '../domain/rules';
import type { ProjectPhase } from '../domain/types';
import { useAdvancePhase, useProject, useProposals } from '../hooks/gpf';
import { today } from '../today';

export function Overview() {
  const project = useProject();
  const proposals = useProposals();
  const advance = useAdvancePhase();
  const chat = useChat();
  const [phaseError, setPhaseError] = useState<string | null>(null);

  if (project.isPending) return <Loading />;
  if (project.isError) return <ErrorBox error={project.error} />;
  const p = project.data;
  const now = today();
  const curIdx = PHASES.findIndex((x) => x.id === p.phase);
  const days = daysBetween(now, p.deadline);
  const high = risksAbove(p.risks, 'alto');
  const exc = p.stages.filter(stageExceedsTolerance);
  const pending = (proposals.data ?? []).filter((x) => x.status === 'pendente');
  const budget = p.stages.reduce((a, s) => a + s.budget, 0);
  const spent = p.stages.reduce((a, s) => a + s.spent, 0);
  const late = p.tasks.filter((t) => isTaskLate(t, now));
  const upcoming = p.tasks
    .filter((t) => t.status !== 'concluida')
    .sort((a, b) => a.end.localeCompare(b.end))
    .slice(0, 5);

  const go = (target: ProjectPhase) => {
    setPhaseError(null);
    advance.mutate(target, { onError: (e) => setPhaseError(e.message) });
  };

  return (
    <div className="stack">
      <PageHead
        title={p.name}
        sub={
          <>
            Patrocinador: {p.sponsor} · início {formatDate(p.start)} · entrega {formatDate(p.deadline)}
            {p.repository && (
              <>
                {' · '}
                <a href={p.repository} target="_blank" rel="noreferrer">
                  repositório
                </a>
              </>
            )}
          </>
        }
      />

      <section className="card assistant-cta" aria-labelledby="cta-gepe">
        <Avatar size={56} online />
        <div style={{ flex: '1 1 260px' }}>
          <h2 id="cta-gepe">Fale com o {ASSISTANT_NAME}, seu gerente de projetos digital</h2>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            Pergunte se o prazo de {formatDate(p.deadline)} está de pé, o que priorizar hoje ou quais riscos pedem decisão.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => chat.setWindowState('open')}>
          Abrir chat
        </button>
      </section>

      <section className="card" aria-labelledby="ciclo">
        <div className="row between">
          <h2 id="ciclo">Ciclo de vida</h2>
          <div className="row">
            <span className="small muted">Avançar para:</span>
            {allowedTransitions(p.phase).map((t) => (
              <button key={t} type="button" className="btn ghost sm" onClick={() => go(t)} disabled={advance.isPending}>
                {phaseLabel(t)}
              </button>
            ))}
            {allowedTransitions(p.phase).length === 0 && <span className="small muted">projeto encerrado</span>}
          </div>
        </div>
        <ol className="phases">
          {PHASES.map((ph, i) => (
            <li key={ph.id} className={`phase ${i === curIdx ? 'current' : i < curIdx ? 'done' : ''}`} aria-current={i === curIdx ? 'step' : undefined}>
              <small>Fase {i + 1}</small>
              {ph.label}
            </li>
          ))}
        </ol>
        {phaseError && <p role="alert" className="error">{phaseError}</p>}
      </section>

      <div className="grid kpis">
        <div className="card tight">
          <span className="small muted">Prazo</span>
          <span className="kpi-value">{days >= 0 ? `${days} dias` : 'vencido'}</span>
          <span className="small muted">{days >= 0 ? `${businessDaysUntil(now, p.deadline)} dias úteis até ${formatDate(p.deadline)}` : `desde ${formatDate(p.deadline)}`}</span>
        </div>
        <div className="card tight">
          <span className="small muted">Progresso</span>
          <span className="kpi-value">{progressPct(p.tasks)}%</span>
          <div className="bar" aria-hidden="true"><span style={{ width: `${progressPct(p.tasks)}%` }} /></div>
          <span className="small muted">{late.length} tarefa(s) atrasada(s)</span>
        </div>
        <div className="card tight">
          <span className="small muted">Riscos altos ou críticos</span>
          <span className="kpi-value">{high.length}</span>
          <span className="small muted">de {p.risks.length} no registro</span>
        </div>
        <div className="card tight">
          <span className="small muted">Esforço usado</span>
          <span className="kpi-value">{Math.round((spent / budget) * 100)}%</span>
          <span className="small muted">
            {spent} de {budget} {p.budget_unit} · {exc.length} estágio(s) em exceção
          </span>
        </div>
        <div className="card tight">
          <span className="small muted">Decisões pendentes</span>
          <span className="kpi-value">{pending.length}</span>
          <Link to="/propostas" className="small">Revisar propostas</Link>
        </div>
      </div>

      <div className="grid two">
        <section className="card" aria-labelledby="proximas">
          <div className="row between">
            <h2 id="proximas">Próximas entregas</h2>
            <Link to="/gantt" className="small">Ver Gantt</Link>
          </div>
          <ul className="list">
            {upcoming.map((t) => (
              <li key={t.id}>
                <div>
                  <div className="title">{t.id} · {t.title}</div>
                  <div className="small muted">{t.owner} · até {formatDate(t.end)}{isTaskLate(t, now) ? ' · atrasada' : ''}</div>
                </div>
                <TaskBadge status={t.status} />
              </li>
            ))}
          </ul>
        </section>
        <section className="card" aria-labelledby="riscos">
          <div className="row between">
            <h2 id="riscos">Maiores riscos</h2>
            <Link to="/riscos" className="small">Ver registro</Link>
          </div>
          <ul className="list">
            {rankRisks(p.risks).slice(0, 4).map((r) => (
              <li key={r.code}>
                <div>
                  <div className="title">{r.code} · {r.description}</div>
                  <div className="small muted">{r.owner} · {r.response || 'sem resposta definida'}</div>
                </div>
                <RiskBadge risk={r} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card" aria-labelledby="beneficios">
        <h2 id="beneficios">Business case: benefícios esperados</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {p.expected_benefits.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
