import { useNavigate } from 'react-router';
import { Avatar } from '../chat/Avatar';
import { ChatThread } from '../chat/ChatThread';
import { ASSISTANT_NAME, useChat } from '../chat/ChatProvider';
import { PageHead } from '../components/ui';

export function Assistant() {
  const { source, setWindowState, clear } = useChat();
  const navigate = useNavigate();
  return (
    <div className="stack">
      <PageHead
        title={`${ASSISTANT_NAME}, o gerente de projetos digital`}
        sub={
          source === 'api'
            ? 'Respostas do agente do backend. Ele sugere, você decide.'
            : 'Respostas por regras sobre os dados do projeto, sem LLM. Ele sugere, você decide.'
        }
      >
        <button type="button" className="btn ghost sm" onClick={clear}>Nova conversa</button>
        <button type="button" className="btn ghost sm" onClick={() => { setWindowState('open'); navigate('/'); }}>Usar janela flutuante</button>
      </PageHead>
      <section className="card chat" aria-label={`Conversa com ${ASSISTANT_NAME}`}>
        <div className="row" style={{ gap: 10 }}>
          <Avatar size={44} online />
          <div>
            <strong>{ASSISTANT_NAME}</strong>
            <div className="small muted">Lê o cronograma, os riscos, os estágios e as propostas dos agentes.</div>
          </div>
        </div>
        <ChatThread inputId="pergunta" />
      </section>
    </div>
  );
}
