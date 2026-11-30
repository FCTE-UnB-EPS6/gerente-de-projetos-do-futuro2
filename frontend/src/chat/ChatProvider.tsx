/**
 * Estado da conversa com o gerente digital, compartilhado entre a tela cheia (`#/assistente`)
 * e o chat flutuante. Também guarda o estado da janela flutuante (fechada, aberta ou minimizada).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ChatMessage } from '../api/client';
import { useApi } from '../hooks/gpf';

export const ASSISTANT_NAME = 'Gerf';
export const ASSISTANT_TAGLINE = 'o gerente do futuro';

export type ChatWindowState = 'closed' | 'open' | 'minimized';

const WELCOME: ChatMessage = {
  role: 'assistant',
  content: `Olá! Eu sou o ${ASSISTANT_NAME}, ${ASSISTANT_TAGLINE}: o gerente de projetos digital do GPF. Acompanho o cronograma, os riscos, o esforço e as propostas dos agentes deste projeto. Pergunte o que quiser ou escolha uma sugestão.`,
};

const WINDOW_KEY = 'gpf:chat-window';

function loadWindowState(): ChatWindowState {
  try {
    const v = window.localStorage.getItem(WINDOW_KEY);
    return v === 'open' || v === 'minimized' ? v : 'closed';
  } catch {
    return 'closed';
  }
}

interface ChatContextValue {
  messages: ChatMessage[];
  busy: boolean;
  source: 'local' | 'api' | null;
  unread: number;
  windowState: ChatWindowState;
  send: (text: string) => Promise<void>;
  setWindowState: (s: ChatWindowState) => void;
  clear: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<'local' | 'api' | null>(null);
  const [unread, setUnread] = useState(0);
  const [windowState, setWindowStateRaw] = useState<ChatWindowState>(loadWindowState);
  const windowRef = useRef(windowState);
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const setWindowState = useCallback((s: ChatWindowState) => {
    windowRef.current = s;
    setWindowStateRaw(s);
    if (s === 'open') setUnread(0);
    try {
      window.localStorage.setItem(WINDOW_KEY, s);
    } catch {
      // sem armazenamento: só em memória
    }
  }, []);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content) return;
      const history: ChatMessage[] = [...messagesRef.current, { role: 'user', content }];
      messagesRef.current = history;
      setMessages(history);
      setBusy(true);
      let reply: ChatMessage;
      try {
        const r = await api.chat(history);
        setSource(r.source);
        reply = { role: 'assistant', content: r.content };
      } catch (e) {
        reply = { role: 'assistant', content: `Não consegui responder agora: ${(e as Error).message}` };
      }
      setMessages((m) => [...m, reply]);
      if (windowRef.current !== 'open') setUnread((n) => n + 1);
      setBusy(false);
    },
    [api],
  );

  const clear = useCallback(() => {
    setMessages([WELCOME]);
    setUnread(0);
  }, []);

  const value = useMemo(
    () => ({ messages, busy, source, unread, windowState, send, setWindowState, clear }),
    [messages, busy, source, unread, windowState, send, setWindowState, clear],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('ChatProvider ausente');
  return ctx;
}
