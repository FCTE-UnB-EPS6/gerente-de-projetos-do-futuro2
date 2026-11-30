import { useState } from 'react';
import { ErrorBox, Loading, PageHead, TASK_STATUSES, formatDate } from '../components/ui';
import { addDays, daysBetween, isTaskLate, parseDate } from '../domain/rules';
import type { Task } from '../domain/types';
import { useProject } from '../hooks/gpf';
import { today } from '../today';

const LABEL_W = 280;
const HEAD_H = 44;
const ROW_H = 40;
const WEEKDAY = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MONTH = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

type Range = 'reta-final' | 'projeto';

export function Gantt() {
  const project = useProject();
  const [range, setRange] = useState<Range>('reta-final');

  if (project.isPending) return <Loading />;
  if (project.isError) return <ErrorBox error={project.error} />;
  const p = project.data;
  const now = today();

  const first = p.tasks.reduce((m, t) => (t.start < m ? t.start : m), p.start);
  const last = p.tasks.reduce((m, t) => (t.end > m ? t.end : m), p.deadline);
  const from = range === 'projeto' ? first : addDays(now < p.deadline ? now : p.deadline, -3);
  const to = addDays(last > p.deadline ? last : p.deadline, 2);
  const dayW = range === 'projeto' ? 12 : 40;
  const n = daysBetween(from, to) + 1;
  const days = Array.from({ length: n }, (_, i) => addDays(from, i));

  const tasks = p.tasks
    .filter((t) => t.end >= from && t.start <= to)
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

  const x = (iso: string) => LABEL_W + daysBetween(from, iso) * dayW;
  const clampIso = (iso: string) => (iso < from ? from : iso > to ? to : iso);

  return (
    <div className="stack">
      <PageHead title="Gantt" sub={`Cronograma das tarefas. A linha azul é hoje; a vermelha é a entrega (${formatDate(p.deadline)}).`}>
        <div className="row" role="group" aria-label="Período">
          <button type="button" className={`btn sm ${range === 'reta-final' ? '' : 'ghost'}`} aria-pressed={range === 'reta-final'} onClick={() => setRange('reta-final')}>Reta final</button>
          <button type="button" className={`btn sm ${range === 'projeto' ? '' : 'ghost'}`} aria-pressed={range === 'projeto'} onClick={() => setRange('projeto')}>Projeto inteiro</button>
        </div>
      </PageHead>

      <div className="legend" aria-hidden="true">
        {TASK_STATUSES.map((s) => (
          <span key={s.id}><i className={`g-${s.id}`} />{s.label}</span>
        ))}
        <span><i style={{ background: 'var(--accent)' }} />Hoje</span>
        <span><i style={{ background: 'var(--danger)' }} />Entrega</span>
      </div>

      <div className="gantt" role="region" aria-label="Diagrama de Gantt" tabIndex={0}>
        <div className="gantt-grid" style={{ gridTemplateColumns: `${LABEL_W}px repeat(${n}, ${dayW}px)` }}>
          <div className="gantt-label" style={{ height: HEAD_H, fontWeight: 600 }}>Tarefa</div>
          {days.map((d) => {
            const dt = parseDate(d);
            const wd = dt.getUTCDay();
            const day = dt.getUTCDate();
            const showMonth = day === 1 || d === from;
            return (
              <div key={d} className={`gantt-head ${wd === 0 || wd === 6 ? 'weekend' : ''} ${d === now ? 'today' : ''}`} title={formatDate(d)}>
                {range === 'projeto' ? (
                  <span>{showMonth ? MONTH[dt.getUTCMonth()] : ''}</span>
                ) : (
                  <>
                    <span>{showMonth ? MONTH[dt.getUTCMonth()] : WEEKDAY[wd]}</span>
                    <span>{day}</span>
                  </>
                )}
              </div>
            );
          })}

          {tasks.map((t) => (
            <Row key={t.id} task={t} days={days} />
          ))}

          {tasks.map((t, i) => {
            const top = HEAD_H + i * ROW_H;
            const late = isTaskLate(t, now);
            if (t.milestone) {
              return <span key={t.id} className="gantt-milestone" style={{ left: x(t.end) + dayW / 2 - 8, top: top + 12 }} title={`${t.title}: ${formatDate(t.end)}`} />;
            }
            const left = x(clampIso(t.start));
            const width = Math.max(dayW, (daysBetween(clampIso(t.start), clampIso(t.end)) + 1) * dayW) - 4;
            return (
              <span
                key={t.id}
                className={`gantt-bar g-${t.status}`}
                style={{ left: left + 2, top: top + 9, width, outline: late ? '2px solid var(--danger)' : undefined }}
                title={`${t.id} ${t.title}: ${formatDate(t.start)} a ${formatDate(t.end)}${late ? ' (atrasada)' : ''}`}
              >
                {width > 60 ? t.owner : ''}
              </span>
            );
          })}

          {now >= from && now <= to && <span className="gantt-line today" style={{ left: x(now) + dayW / 2, top: HEAD_H }} aria-hidden="true" />}
          {p.deadline >= from && p.deadline <= to && <span className="gantt-line deadline" style={{ left: x(p.deadline) + dayW / 2, top: HEAD_H }} aria-hidden="true" />}
        </div>
      </div>

      <section className="card" aria-labelledby="tabela-crono">
        <h2 id="tabela-crono">Tarefas no período</h2>
        <div className="table-wrap">
          <table style={{ minWidth: 640 }}>
            <thead><tr><th>Tarefa</th><th>Responsável</th><th>Início</th><th>Fim</th><th>Depende de</th></tr></thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.id}</strong> {t.title}</td>
                  <td>{t.owner}</td>
                  <td>{formatDate(t.start)}</td>
                  <td>{formatDate(t.end)}{isTaskLate(t, now) ? ' · atrasada' : ''}</td>
                  <td>{t.depends_on.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Row({ task, days }: { task: Task; days: string[] }) {
  return (
    <>
      <div className="gantt-label" title={task.title}>
        <span className="small muted">{task.id}</span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.title}</span>
      </div>
      {days.map((d) => {
        const wd = parseDate(d).getUTCDay();
        return <div key={d} className={`gantt-cell ${wd === 0 || wd === 6 ? 'weekend' : ''}`} />;
      })}
    </>
  );
}
