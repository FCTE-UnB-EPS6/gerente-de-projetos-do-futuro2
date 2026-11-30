import { useLocation, useNavigate } from 'react-router';
import { Avatar } from './Avatar';
import { ChatThread } from './ChatThread';
import { ASSISTANT_NAME, useChat } from './ChatProvider';

function Glyph({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * Chat de atendimento do gerente digital, presente em todas as telas (exceto na de chat em tela cheia).
 * Três estados: fechado (só o botão com o avatar), aberto (janela flutuante) e minimizado (barra).
 */
export function FloatingChat() {
  const { windowState, setWindowState, unread, busy } = useChat();
  const location = useLocation();
  const navigate = useNavigate();

  if (location.pathname === '/assistente') return null;

  if (windowState === 'closed') {
    return (
      <button type="button" className="chat-launcher" onClick={() => setWindowState('open')} aria-label={`Conversar com ${ASSISTANT_NAME}, o gerente digital`}>
        <Avatar size={56} online />
        <span className="chat-launcher-label">Fale com o {ASSISTANT_NAME}</span>
        {unread > 0 && <span className="chat-unread" aria-label={`${unread} nova(s)`}>{unread}</span>}
      </button>
    );
  }

  if (windowState === 'minimized') {
    return (
      <div className="chat-minimized" role="region" aria-label={`Chat com ${ASSISTANT_NAME} minimizado`}>
        <button type="button" className="chat-min-open" onClick={() => setWindowState('open')} aria-label={`Abrir conversa com ${ASSISTANT_NAME}`}>
          <Avatar size={32} online />
          <span>
            <strong>{ASSISTANT_NAME}</strong>
            <small>{busy ? 'digitando…' : unread > 0 ? `${unread} nova(s) mensagem(ns)` : 'gerente digital'}</small>
          </span>
        </button>
        <button type="button" className="icon-btn" onClick={() => setWindowState('closed')} aria-label="Fechar chat">
          <Glyph d="M6 6l12 12M18 6L6 18" />
        </button>
      </div>
    );
  }

  return (
    <section
      className="chat-window"
      role="dialog"
      aria-modal="false"
      aria-label={`Chat com ${ASSISTANT_NAME}, o gerente de projetos digital`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setWindowState('minimized');
      }}
    >
      <header className="chat-head">
        <Avatar size={40} online />
        <div className="chat-title">
          <strong>{ASSISTANT_NAME}</strong>
          <small>Gerente de projetos digital · online</small>
        </div>
        <div className="chat-actions">
          <button type="button" className="icon-btn" onClick={() => navigate('/assistente')} aria-label="Abrir em tela cheia" title="Tela cheia">
            <Glyph d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </button>
          <button type="button" className="icon-btn" onClick={() => setWindowState('minimized')} aria-label="Minimizar chat" title="Minimizar">
            <Glyph d="M5 12h14" />
          </button>
          <button type="button" className="icon-btn" onClick={() => setWindowState('closed')} aria-label="Fechar chat" title="Fechar">
            <Glyph d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>
      </header>
      <div className="chat-body">
        <ChatThread compact inputId="pergunta-flutuante" autoFocus />
      </div>
      <p className="chat-foot">O {ASSISTANT_NAME} sugere; quem decide é você.</p>
    </section>
  );
}
