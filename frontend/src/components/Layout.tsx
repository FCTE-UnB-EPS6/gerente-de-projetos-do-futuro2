import { NavLink, Outlet } from 'react-router';
import { FloatingChat } from '../chat/FloatingChat';
import { useApi, useHealth, useProposals, useReset } from '../hooks/gpf';
import { Icon } from './ui';

const NAV = [
  { to: '/', label: 'Visão geral', icon: 'home' },
  { to: '/assistente', label: 'Gerente digital', icon: 'chat' },
  { to: '/kanban', label: 'Kanban', icon: 'kanban' },
  { to: '/gantt', label: 'Gantt', icon: 'gantt' },
  { to: '/riscos', label: 'Riscos', icon: 'risk' },
  { to: '/estagios', label: 'Estágios', icon: 'stage' },
  { to: '/propostas', label: 'Propostas', icon: 'inbox' },
  { to: '/predicao', label: 'Risco preditivo', icon: 'chart' },
] as const;

export function Layout() {
  const api = useApi();
  const proposals = useProposals();
  const health = useHealth();
  const reset = useReset();
  const pending = proposals.data?.filter((p) => p.status === 'pendente').length ?? 0;

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="GPF, início">
          <span className="brand-mark" aria-hidden="true">GPF</span>
          <span>
            <strong style={{ fontFamily: 'var(--display)' }}>Gerente de Projetos</strong>
            <small>do Futuro</small>
          </span>
        </NavLink>
        <nav className="nav" aria-label="Seções">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}>
              <Icon name={n.icon} />
              {n.label}
              {n.to === '/propostas' && pending > 0 && (
                <span className="badge st-pendente count" aria-label={`${pending} pendentes`}>
                  {pending}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="note">Os agentes propõem e o humano decide. Nenhuma proposta altera o projeto sem um revisor identificado.</div>
          <div>
            {api.mode === 'mock' ? 'Modo demonstração: dados salvos neste navegador.' : `API: ${health.data ? `ok (v${health.data.version})` : health.isError ? 'indisponível' : '…'}`}
          </div>
          {api.mode === 'mock' && (
            <button type="button" className="btn ghost sm" onClick={() => reset.mutate()} disabled={reset.isPending}>
              Restaurar dados de exemplo
            </button>
          )}
        </div>
      </aside>
      <main className="main" id="conteudo">
        <Outlet />
      </main>
      <FloatingChat />
    </div>
  );
}
