import { useState } from 'react';
import { ErrorBox, Loading, PageHead, ProposalBadge, useReviewer } from '../components/ui';
import { useDecideProposal, useProposals, useRunAgents } from '../hooks/gpf';

export function Proposals() {
  const proposals = useProposals();
  const run = useRunAgents();
  const decide = useDecideProposal();
  const [reviewer, setReviewer] = useReviewer();
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'pendente' | 'todas'>('pendente');

  if (proposals.isPending) return <Loading />;
  if (proposals.isError) return <ErrorBox error={proposals.error} />;
  const noReviewer = !reviewer.trim();
  const list = [...proposals.data]
    .filter((p) => filter === 'todas' || p.status === 'pendente')
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const act = (id: string, status: 'aprovada' | 'rejeitada') => {
    setError(null);
    decide.mutate({ id, reviewer, status }, { onError: (e) => setError(e.message) });
  };

  return (
    <div className="stack">
      <PageHead title="Propostas dos agentes" sub="Os agentes analisam o projeto e propõem. Nada tem efeito sem a decisão de um revisor humano identificado." />
      <section className="card">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="label" style={{ flex: '1 1 260px' }}>
            Revisor
            <input className="field" value={reviewer} onChange={(e) => setReviewer(e.target.value)} placeholder="Seu nome" autoComplete="name" />
          </label>
          <label className="label" style={{ flex: '0 1 200px' }}>
            Mostrar
            <select className="field" value={filter} onChange={(e) => setFilter(e.target.value as 'pendente' | 'todas')}>
              <option value="pendente">Só pendentes</option>
              <option value="todas">Todas</option>
            </select>
          </label>
          <button type="button" className="btn ghost" onClick={() => run.mutate()} disabled={run.isPending}>
            Rodar agentes agora
          </button>
        </div>
        {noReviewer && <p className="small muted" style={{ margin: 0 }}>Preencha o revisor para liberar aprovar e rejeitar.</p>}
        {error && <p role="alert" className="error" style={{ margin: 0 }}>{error}</p>}
      </section>

      {list.length === 0 && <p className="muted">Nenhuma proposta {filter === 'pendente' ? 'pendente' : ''}.</p>}
      {list.map((p) => (
        <article key={p.id} className="card" aria-label={p.summary}>
          <div className="row between" style={{ alignItems: 'flex-start' }}>
            <div className="stack" style={{ gap: 6, flex: '1 1 380px', minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}>
                <ProposalBadge status={p.status} />
                <span className="small muted">{p.agent} · {p.id}</span>
              </div>
              <strong>{p.summary}</strong>
              <span>{p.rationale}</span>
              {p.reviewer && <span className="small muted">Decidida por {p.reviewer}</span>}
            </div>
            {p.status === 'pendente' && (
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn ghost" disabled={noReviewer || decide.isPending} onClick={() => act(p.id, 'rejeitada')}>Rejeitar</button>
                <button type="button" className="btn" disabled={noReviewer || decide.isPending} onClick={() => act(p.id, 'aprovada')}>Aprovar</button>
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
