import { useState, type ReactNode } from 'react';
import { LEVEL_LABEL, riskLevel, riskScore } from '../domain/rules';
import type { ProposalStatus, Risk, TaskStatus } from '../domain/types';

export function RiskBadge({ risk }: { risk: Pick<Risk, 'probability' | 'impact'> }) {
  const lv = riskLevel(risk);
  return (
    <span className={`badge lv-${lv}`}>
      {riskScore(risk)} · {LEVEL_LABEL[lv]}
    </span>
  );
}

const PROPOSAL_LABEL: Record<ProposalStatus, string> = { pendente: 'pendente', aprovada: 'aprovada', rejeitada: 'rejeitada' };
export function ProposalBadge({ status }: { status: ProposalStatus }) {
  return <span className={`badge st-${status}`}>{PROPOSAL_LABEL[status]}</span>;
}

export const TASK_STATUSES: { id: TaskStatus; label: string }[] = [
  { id: 'a_fazer', label: 'A fazer' },
  { id: 'em_andamento', label: 'Em andamento' },
  { id: 'em_revisao', label: 'Em revisão' },
  { id: 'bloqueada', label: 'Bloqueada' },
  { id: 'concluida', label: 'Concluída' },
];
export const taskStatusLabel = (s: TaskStatus) => TASK_STATUSES.find((t) => t.id === s)?.label ?? s;

export function TaskBadge({ status }: { status: TaskStatus }) {
  return <span className={`badge ts-${status}`}>{taskStatusLabel(status)}</span>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="sub" style={{ margin: '4px 0 0' }}>{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </header>
  );
}

export function Loading() {
  return <p className="muted" role="status">Carregando…</p>;
}

export function ErrorBox({ error }: { error: unknown }) {
  return (
    <p role="alert" className="banner">
      {error instanceof Error ? error.message : 'Algo deu errado.'}
    </p>
  );
}

const REVIEWER_KEY = 'gpf:reviewer';
/** Nome do revisor humano, lembrado por navegador (conveniência; não é autenticação). */
export function useReviewer(): [string, (v: string) => void] {
  const [value, setValue] = useState(() => {
    try {
      return window.localStorage.getItem(REVIEWER_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const set = (v: string) => {
    setValue(v);
    try {
      window.localStorage.setItem(REVIEWER_KEY, v);
    } catch {
      // sem armazenamento: só em memória
    }
  };
  return [value, set];
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatShort(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

/** Ícones de traço simples (decorativos). */
const paths: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  risk: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  stage: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  inbox: 'M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l1 3h6l1-3h5',
  chart: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  chat: 'M4 5h16v11H8l-4 4z',
  kanban: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  gantt: 'M4 6h9M8 12h10M6 18h7M2 3v18',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
