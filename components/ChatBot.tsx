'use client';
import { useEffect, useRef, useState } from 'react';
import { setState, useStore } from '@/lib/store';

type Message = { role: 'user' | 'assistant'; text: string; error?: boolean };

const WELCOME = 'Hello! I’m the Exora assistant. Ask me anything about our stands, our custom pavilions or your next show.';
const SUGGESTIONS = ['What services do you offer?', 'How do I get a quote?', 'Tell me about this pavilion'];

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateVisitorId(): string {
  const key = 'exora_visitor_id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const fresh = makeId();
    window.localStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return makeId();
  }
}

function RobotIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v3" />
      <circle cx="12" cy="2.5" r="1" fill="currentColor" stroke="none" />
      <rect x="4" y="6" width="16" height="12" rx="4" />
      <path d="M2 11h2M20 11h2" />
      <circle cx="9.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9 15c1 .8 5 .8 6 0" />
      <path d="M8 18v2M16 18v2" />
    </svg>
  );
}

export default function ChatBot() {
  const ready = useStore('ready');
  const open = useStore('chat');
  const setOpen = (chat: boolean) => setState({ chat });
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', text: WELCOME }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const visitorIdRef = useRef('');
  const sessionIdRef = useRef('');

  useEffect(() => {
    visitorIdRef.current = getOrCreateVisitorId();
    sessionIdRef.current = makeId();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (boxRef.current?.contains(t) || fabRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKey);
    const id = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      document.removeEventListener('pointerdown', onOutside, true);
      document.removeEventListener('keydown', onKey);
      clearTimeout(id);
    };
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading, open]);

  if (!ready) return null;

  const send = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    const next: Message[] = [...messages, { role: 'user', text }];
    setMessages(next);
    if (!textOverride) setInput('');
    setLoading(true);
    try {
      const visitorId = visitorIdRef.current || (visitorIdRef.current = getOrCreateVisitorId());
      const sessionId = sessionIdRef.current || (sessionIdRef.current = makeId());
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          sessionId,
          messages: next.filter((m, i) => i > 0 && !m.error).map(({ role, text: msgText }) => ({ role, text: msgText })),
        }),
      });
      const data = await res.json();
      const ok = Boolean(res.ok && data?.reply);
      const reply = ok
        ? String(data.reply)
        : 'Sorry, something went wrong. You can write to us at contact@exora-events.com.';
      setMessages((prev) => [...prev, { role: 'assistant', text: reply, error: !ok }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'I can’t reach the server right now. You can write to us at contact@exora-events.com.', error: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {open && (
        <aside className="chat-box" ref={boxRef} data-lenis-prevent role="dialog" aria-label="Exora assistant">
          <header className="chat-head">
            <div className="chat-title">
              <span className="chat-avatar"><RobotIcon size={18} /></span>
              <div>
                <p className="chat-name">Exora assistant</p>
                <p className="mono chat-sub">ONLINE · EXORA EVENTS</p>
              </div>
            </div>
            <button type="button" className="chat-close" onClick={() => setOpen(false)} aria-label="Close the chat">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M3 3l10 10M13 3L3 13" />
              </svg>
            </button>
          </header>

          <div className="chat-list" ref={listRef} data-lenis-prevent onWheel={(e) => e.stopPropagation()}>
            {messages.map((m, i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                <p>{m.text}</p>
              </div>
            ))}
            {messages.length === 1 && !loading && (
              <div className="chat-chips">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="chat-chip" onClick={() => send(s)}>{s}</button>
                ))}
              </div>
            )}
            {loading && (
              <div className="chat-msg assistant typing" aria-label="Typing">
                <span /><span /><span />
              </div>
            )}
          </div>

          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask your question…"
              disabled={loading}
              maxLength={800}
            />
            <button type="submit" className="chat-send" disabled={loading || !input.trim()} aria-label="Send">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </button>
          </form>
        </aside>
      )}

      <button
        ref={fabRef}
        type="button"
        className={`chat-fab ${open ? 'open' : ''}`}
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close the Exora assistant' : 'Open the Exora assistant'}
        aria-expanded={open}
      >
        <RobotIcon size={24} />
      </button>
    </>
  );
}

