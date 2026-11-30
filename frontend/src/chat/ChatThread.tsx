import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SUGGESTIONS } from './assistant';
import { Avatar } from './Avatar';
import { ASSISTANT_NAME, useChat } from './ChatProvider';

/** Lista de mensagens, sugestões e campo de envio. Usado na tela cheia e no chat flutuante. */
export function ChatThread({ compact = false, inputId, autoFocus = false }: { compact?: boolean; inputId: string; autoFocus?: boolean }) {
  const { messages, busy, send } = useChat();
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    void send(input);
    setInput('');
  };

  const suggestions = compact ? SUGGESTIONS.slice(0, 3) : SUGGESTIONS;
  const showSuggestions = !compact || messages.length <= 1;

  return (
    <>
      <div ref={listRef} className="messages" role="log" aria-live="polite" aria-relevant="additions" aria-label={`Conversa com ${ASSISTANT_NAME}`}>
        {messages.map((m, i) => (
          <div key={i} className={`msg-row ${m.role}`}>
            {m.role === 'assistant' && <Avatar size={compact ? 28 : 32} />}
            <div className={`msg ${m.role}`}>
              <span className="who">{m.role === 'user' ? 'Você' : ASSISTANT_NAME}</span>
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="msg-row assistant">
            <Avatar size={compact ? 28 : 32} />
            <div className="msg assistant typing" aria-label={`${ASSISTANT_NAME} está digitando`}>
              <span /><span /><span />
            </div>
          </div>
        )}
      </div>
      {showSuggestions && (
        <div className="chips" aria-label="Sugestões">
          {suggestions.map((s) => (
            <button key={s} type="button" className="chip" onClick={() => void send(s)} disabled={busy}>
              {s}
            </button>
          ))}
        </div>
      )}
      <form className="composer" onSubmit={submit}>
        <label htmlFor={inputId} className="sr-only">Sua pergunta</label>
        <input
          ref={inputRef}
          id={inputId}
          className="field"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={compact ? 'Escreva sua pergunta…' : 'Pergunte sobre prazo, riscos, tarefas…'}
          autoComplete="off"
        />
        <button type="submit" className="btn" disabled={busy || !input.trim()}>Enviar</button>
      </form>
    </>
  );
}
