'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Loader2, User, Bot, Database } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Message =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; retrievedCount?: number; streaming?: boolean };

// Simple inline renderer for assistant responses
function AssistantText({ content }: { content: string }) {
  const parts = content.split(/(\[Item #\d+[^\]]*\])/g);
  return (
    <span>
      {parts.map((part, i) =>
        /^\[Item #\d+/.test(part) ? (
          <code key={i} className="text-blue-300 text-xs font-mono bg-blue-950/40 px-1 rounded">
            {part}
          </code>
        ) : (
          part
        )
      )}
    </span>
  );
}

export default function AskPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom as messages stream in
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setInput('');
    setLoading(true);

    const userMsg: Message = { role: 'user', content: question };
    const assistantMsg: Message = {
      role: 'assistant',
      content: '',
      streaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? `Server error ${res.status}`);
      }

      const retrievedCount = parseInt(
        res.headers.get('X-Retrieved-Count') ?? '0',
        10
      );

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let accum = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accum += chunk;

        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last.role === 'assistant') {
            updated[updated.length - 1] = {
              ...last,
              content: accum,
              retrievedCount,
              streaming: true,
            };
          }
          return updated;
        });
      }

      // Finalize
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last.role === 'assistant') {
          updated[updated.length - 1] = {
            ...last,
            content: accum,
            retrievedCount,
            streaming: false,
          };
        }
        return updated;
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last.role === 'assistant') {
          updated[updated.length - 1] = {
            ...last,
            content: `Error: ${msg}`,
            streaming: false,
          };
        }
        return updated;
      });
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="flex flex-col h-full max-w-3xl mx-auto">
      {/* Header */}
      <div className="px-6 py-5 border-b border-zinc-800 shrink-0">
        <h1 className="text-lg font-semibold text-zinc-100">Ask</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Query your saved intelligence. The model searches relevant items and answers with citations.
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="py-16 text-center space-y-3">
            <Bot className="h-8 w-8 text-zinc-700 mx-auto" />
            <p className="text-sm text-zinc-600">
              Ask a question about your saved articles.
            </p>
            <div className="flex flex-wrap justify-center gap-2 mt-4">
              {[
                'What are the latest AI safety concerns?',
                'Summarize recent cybersecurity threats',
                'What policy changes happened this week?',
              ].map((q) => (
                <button
                  key={q}
                  onClick={() => setInput(q)}
                  className="text-xs px-3 py-1.5 rounded-full border border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <div className="h-7 w-7 rounded-full bg-blue-900/50 border border-blue-800/50 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="h-3.5 w-3.5 text-blue-400" />
              </div>
            )}

            <div className={`max-w-[80%] space-y-1 ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
              <div
                className={`rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-tr-sm'
                    : 'bg-zinc-800 text-zinc-200 rounded-tl-sm'
                }`}
              >
                {msg.role === 'user' ? (
                  msg.content
                ) : (
                  <>
                    <AssistantText content={msg.content} />
                    {msg.role === 'assistant' && msg.streaming && (
                      <span className="inline-block h-3.5 w-0.5 bg-zinc-400 animate-pulse ml-0.5 align-middle" />
                    )}
                  </>
                )}
              </div>

              {msg.role === 'assistant' && !msg.streaming && msg.retrievedCount !== undefined && (
                <div className="flex items-center gap-1 text-xs text-zinc-600 px-1">
                  <Database className="h-3 w-3" />
                  <span>Retrieved {msg.retrievedCount} item{msg.retrievedCount !== 1 ? 's' : ''} for context</span>
                </div>
              )}
            </div>

            {msg.role === 'user' && (
              <div className="h-7 w-7 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center shrink-0 mt-0.5">
                <User className="h-3.5 w-3.5 text-zinc-400" />
              </div>
            )}
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-6 py-4 border-t border-zinc-800 shrink-0">
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your saved items…"
            disabled={loading}
            className="flex-1 h-10 px-4 text-sm rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60"
            autoFocus
          />
          <Button
            type="submit"
            variant="primary"
            size="icon"
            disabled={!input.trim() || loading}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
        <p className="text-xs text-zinc-700 mt-2">
          Keyword search retrieves relevant items; the model synthesizes an answer with citations.
        </p>
      </div>
    </div>
  );
}
