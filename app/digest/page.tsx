'use client';

import { useState, useEffect } from 'react';
import { Loader2, RefreshCw, Calendar, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DigestMeta {
  digest: {
    id: number;
    created_at: string;
    content: string;
    week_start: string;
    week_end: string;
  } | null;
  itemCount: number;
  recentCount: number;
}

// Simple inline markdown renderer
function ProseContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        if (line.startsWith('## ')) {
          return (
            <h2
              key={i}
              className="text-sm font-semibold text-zinc-100 mt-6 mb-2 pt-4 border-t border-zinc-800 first-of-type:border-0 first-of-type:pt-0 first-of-type:mt-0"
            >
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h3 key={i} className="text-sm font-semibold text-zinc-200 mt-3 mb-1">
              {line.slice(4)}
            </h3>
          );
        }
        if (/^[-*]\s/.test(line)) {
          return (
            <div key={i} className="flex gap-2 text-sm text-zinc-300 leading-relaxed">
              <span className="text-zinc-600 shrink-0 mt-1">·</span>
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        if (/^\d+\.\s/.test(line)) {
          const dot = line.indexOf('. ');
          return (
            <div key={i} className="flex gap-2 text-sm text-zinc-300 leading-relaxed">
              <span className="text-zinc-600 shrink-0 font-mono text-xs mt-0.5">
                {line.slice(0, dot + 1)}
              </span>
              <span>{line.slice(dot + 2)}</span>
            </div>
          );
        }
        if (line.trim() === '') {
          return <div key={i} className="h-1" />;
        }
        // Bold: **text**
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="text-sm text-zinc-300 leading-relaxed">
            {parts.map((part, j) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={j} className="text-zinc-100 font-semibold">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                part
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export default function DigestPage() {
  const [meta, setMeta] = useState<DigestMeta | null>(null);
  const [content, setContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadMeta() {
    try {
      const res = await fetch('/api/digest');
      const data = (await res.json()) as DigestMeta;
      setMeta(data);
      if (data.digest) {
        setContent(data.digest.content);
      }
    } catch {
      /* ok */
    }
  }

  useEffect(() => {
    loadMeta();
  }, []);

  async function generate() {
    setGenerating(true);
    setError(null);
    setContent('');

    try {
      const res = await fetch('/api/digest', { method: 'POST' });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? `Server error ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setContent((prev) => prev + chunk);
      }

      // Refresh meta (picks up the newly saved digest)
      await loadMeta();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setGenerating(false);
    }
  }

  const hasEnoughItems = (meta?.recentCount ?? 0) > 0;

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Weekly Digest</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Synthesized brief from the last 7 days of saved items.
          </p>
        </div>

        <Button
          onClick={generate}
          disabled={generating || !hasEnoughItems}
          variant="primary"
          className="shrink-0"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              Generate Digest
            </>
          )}
        </Button>
      </div>

      {/* Stats */}
      {meta && (
        <div className="flex items-center gap-4 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            {meta.recentCount} item{meta.recentCount !== 1 ? 's' : ''} in last 7 days
          </span>
          {meta.digest && (
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Last generated {new Date(meta.digest.created_at).toLocaleDateString()}
            </span>
          )}
        </div>
      )}

      {!hasEnoughItems && meta !== null && (
        <div className="rounded-lg border border-amber-900/50 bg-amber-950/20 px-4 py-3">
          <p className="text-sm text-amber-300">
            No items saved in the last 7 days.{' '}
            <a href="/inbox" className="underline hover:text-amber-200">
              Add some articles first
            </a>
            .
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/30 px-4 py-3">
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {/* Content */}
      {content && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 px-5 py-4">
          <ProseContent content={content} />
          {generating && (
            <span className="inline-block h-4 w-0.5 bg-blue-400 animate-pulse ml-0.5 align-middle" />
          )}
        </div>
      )}

      {!content && !generating && !error && meta?.digest === null && meta !== null && (
        <div className="py-16 text-center text-zinc-600 text-sm">
          No digest generated yet. Click &ldquo;Generate Digest&rdquo; above.
        </div>
      )}
    </div>
  );
}
