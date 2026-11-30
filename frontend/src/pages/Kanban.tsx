import { useState, type DragEvent, type FormEvent } from 'react';
import { ErrorBox, Loading, PageHead, TASK_STATUSES, formatShort } from '../components/ui';
import { blockedByDependency, isTaskLate } from '../domain/rules';
import type { Task, TaskStatus } from '../domain/types';
import { useAddTask, useProject, useUpdateTask } from '../hooks/gpf';
import { today } from '../today';

export function Kanban() {
  const project = useProject();
  const update = useUpdateTask();
  const add = useAddTask();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const [owner, setOwner] = useState('todas');
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (project.isPending) return <Loading />;
  if (project.isError) return <ErrorBox error={project.error} />;
  const p = project.data;
  const now = today();
  const owners = Array.from(new Set(p.tasks.map((t) => t.owner))).sort();
  const tasks = p.tasks.filter((t) => owner === 'todas' || t.owner === owner);

  const move = (id: string, status: TaskStatus) => {
    setError(null);
    update.mutate({ id, patch: { status } }, { onError: (e) => setError(e.message) });
  };

  const onDrop = (status: TaskStatus) => (e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragging;
    setOver(null);
    setDragging(null);
    if (id) move(id, status);
  };

  return (
    <div className="stack">
      <PageHead title="Kanban" sub="Arraste os cartões entre as colunas ou use o seletor de cada cartão (funciona no teclado).">
        <label className="label" style={{ flexDirection: 'row', alignItems: 'center' }}>
          Responsável
          <select className="field" style={{ width: 'auto' }} value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="todas">Todos</option>
            {owners.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}>Nova tarefa</button>
      </PageHead>

      {showForm && (
        <NewTaskForm
          stages={p.stages.map((s) => s.name)}
          deadline={p.deadline}
          onCancel={() => setShowForm(false)}
          onSave={(task) => {
            setError(null);
            add.mutate(task, { onSuccess: () => setShowForm(false), onError: (e) => setError(e.message) });
          }}
        />
      )}
      {error && <p role="alert" className="error" style={{ margin: 0 }}>{error}</p>}

      <div className="board">
        {TASK_STATUSES.map((col) => {
          const items = tasks.filter((t) => t.status === col.id).sort((a, b) => a.end.localeCompare(b.end));
          return (
            <section
              key={col.id}
              className={`column ${over === col.id ? 'over' : ''}`}
              aria-label={`${col.label}, ${items.length} tarefa(s)`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (over !== col.id) setOver(col.id);
              }}
              onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
              onDrop={onDrop(col.id)}
            >
              <div className="column-head">
                <span>{col.label}</span>
                <span className={`badge ts-${col.id}`}>{items.length}</span>
              </div>
              {items.map((t) => (
                <Card key={t.id} task={t} all={p.tasks} late={isTaskLate(t, now)} dragging={dragging === t.id} onDragStart={setDragging} onMove={move} />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Card({
  task: t,
  all,
  late,
  dragging,
  onDragStart,
  onMove,
}: {
  task: Task;
  all: Task[];
  late: boolean;
  dragging: boolean;
  onDragStart: (id: string | null) => void;
  onMove: (id: string, s: TaskStatus) => void;
}) {
  const waiting = blockedByDependency(t, all);
  return (
    <article
      className={`task ${dragging ? 'dragging' : ''} ${late ? 'late' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', t.id);
        e.dataTransfer.effectAllowed = 'move';
        // Mudar o DOM do cartão dentro do dragstart cancela o arraste no Chromium: adia o estado.
        window.setTimeout(() => onDragStart(t.id), 0);
      }}
      onDragEnd={() => onDragStart(null)}
      aria-label={`${t.id} ${t.title}`}
    >
      <strong style={{ fontSize: 14 }}>{t.title}</strong>
      <div className="meta">
        <span>{t.id}</span>
        <span>{t.owner}</span>
        <span>{t.milestone ? `marco ${formatShort(t.end)}` : `${formatShort(t.start)} → ${formatShort(t.end)}`}</span>
        {late && <span className="badge lv-critico">atrasada</span>}
      </div>
      {waiting.length > 0 && t.status !== 'concluida' && (
        <span className="small muted">Depende de {waiting.map((w) => w.id).join(', ')}</span>
      )}
      <label className="sr-only" htmlFor={`st-${t.id}`}>Mover {t.id} para</label>
      <select id={`st-${t.id}`} className="field" value={t.status} onChange={(e) => onMove(t.id, e.target.value as TaskStatus)}>
        {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </article>
  );
}

function NewTaskForm({
  stages,
  deadline,
  onSave,
  onCancel,
}: {
  stages: string[];
  deadline: string;
  onSave: (t: Omit<Task, 'id'>) => void;
  onCancel: () => void;
}) {
  const now = today();
  const [f, setF] = useState({ title: '', owner: '', start: now, end: now < deadline ? deadline : now, stage: stages[stages.length - 1] ?? '' });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ ...f, title: f.title.trim(), owner: f.owner.trim() || 'sem responsável', status: 'a_fazer', depends_on: [] });
  };
  return (
    <form className="card" onSubmit={submit} aria-label="Nova tarefa">
      <div className="form-grid">
        <label className="label">Título<input className="field" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label className="label">Responsável<input className="field" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} /></label>
        <label className="label">Início<input className="field" type="date" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
        <label className="label">Fim<input className="field" type="date" required value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></label>
        <label className="label">Estágio
          <select className="field" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>
            {stages.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="row">
        <button type="submit" className="btn">Adicionar</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
