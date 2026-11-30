import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage } from '../api/client';
import { SUGGESTIONS } from '../chat/assistant';
import { PageHead } from '../components/ui';
import { useApi } from '../hooks/gpf';

const WELCOME: ChatMessage = {
  role: 'assistant',
  content:
    'Olá! Sou o gerente de projetos digital do GPF. Acompanho o cronograma, os riscos, o esforço e as propostas dos agentes deste projeto. Pergunte o que quiser ou escolha uma das sugestões abaixo.',
};

export function Assistant() {
  const api = useApi();
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<'local' | 'api' | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    const history: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(history);
    setInput('');
    setBusy(true);
    try {
      const reply = await api.chat(history);
      setSource(reply.source);
      setMessages((m) => [...m, { role: 'assistant', content: reply.content }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: `Não consegui responder agora: ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  return (
    <div className="stack">
      <PageHead
        title="Gerente de projetos digital"
        sub={
          source === 'api'
            ? 'Respostas do agente do backend. Ele sugere, você decide.'
            : 'Respostas por regras sobre os dados do projeto, sem LLM. Ele sugere, você decide.'
        }
      />
      <section className="card chat" aria-label="Conversa com o gerente digital">
        <div className="messages" role="log" aria-live="polite" aria-relevant="additions">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              <span className="who">{m.role === 'user' ? 'Você' : 'Gerente digital'}</span>
              {m.content}
            </div>
          ))}
          {busy && <div className="msg assistant muted">Analisando o projeto…</div>}
          <div ref={endRef} />
        </div>
        <div className="chips" aria-label="Sugestões">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="chip" onClick={() => void send(s)} disabled={busy}>
              {s}
            </button>
          ))}
        </div>
        <form className="composer" onSubmit={submit}>
          <label htmlFor="pergunta" className="sr-only">Sua pergunta</label>
          <input id="pergunta" className="field" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Pergunte sobre prazo, riscos, tarefas…" autoComplete="off" />
          <button type="submit" className="btn" disabled={busy || !input.trim()}>Enviar</button>
        </form>
      </section>
    </div>
  );
}
