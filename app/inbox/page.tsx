'use client';

import { useState, useRef } from 'react';
import { Loader2, Sparkles, RotateCcw, ArrowRight, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, RelevanceDots } from '@/components/ui/badge';
import type { DbItem } from '@/lib/db';

type ParsedItem = Omit<DbItem, 'key_claims' | 'tags'> & {
  key_claims: string[];
  tags: string[];
};

function parseItem(raw: DbItem): ParsedItem {
  let key_claims: string[] = [];
  let tags: string[] = [];
  try { key_claims = JSON.parse(raw.key_claims); } catch { /* ok */ }
  try { tags = JSON.parse(raw.tags); } catch { /* ok */ }
  return { ...raw, key_claims, tags };
}

function ResultCard({ item }: { item: ParsedItem }) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [claimsOpen, setClaimsOpen] = useState(true);
  const [rawOpen, setRawOpen] = useState(false);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-sm font-semibold text-zinc-100 leading-snug flex-1">
            {item.title}
          </h2>
          <RelevanceDots value={item.action_relevance} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          {item.source && <span className="font-medium text-zinc-400">{item.source}</span>}
          {item.source && <span>·</span>}
          <span>{new Date(item.created_at).toLocaleDateString()}</span>
          <span>·</span>
          <Badge variant="category" category={item.category}>{item.category}</Badge>
          <span className="ml-auto text-zinc-600">#{item.id}</span>
        </div>
      </div>

      {/* Why it matters */}
      <div className="mx-4 mb-3 px-3 py-2 rounded bg-blue-950/40 border border-blue-900/50">
        <p className="text-xs text-blue-300 leading-relaxed">
          <span className="font-semibold text-blue-200 mr-1">Why it matters:</span>
          {item.why_it_matters}
        </p>
      </div>

      {/* Key Claims */}
      <div className="border-t border-zinc-800">
        <button
          onClick={() => setClaimsOpen(!claimsOpen)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-colors"
        >
          <span>Key Claims ({item.key_claims.length})</span>
          <span className="text-zinc-600">{claimsOpen ? '▲' : '▼'}</span>
        </button>
        {claimsOpen && item.key_claims.length > 0 && (
          <ul className="px-4 pb-3 space-y-1">
            {item.key_claims.map((claim, i) => (
              <li key={i} className="flex gap-2 text-xs text-zinc-300">
                <span className="text-zinc-600 shrink-0 mt-0.5">·</span>
                <span>{claim}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Summary */}
      <div className="border-t border-zinc-800">
        <button
          onClick={() => setSummaryOpen(!summaryOpen)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-colors"
        >
          <span>Summary</span>
          <span className="text-zinc-600">{summaryOpen ? '▲' : '▼'}</span>
        </button>
        {summaryOpen && (
          <p className="px-4 pb-3 text-xs text-zinc-300 leading-relaxed">
            {item.summary}
          </p>
        )}
      </div>

      {/* Tags */}
      {item.tags.length > 0 && (
        <div className="border-t border-zinc-800 px-4 py-3 flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <Badge key={tag} variant="tag">{tag}</Badge>
          ))}
        </div>
      )}

      {/* Raw text toggle */}
      <div className="border-t border-zinc-800">
        <button
          onClick={() => setRawOpen(!rawOpen)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs font-medium text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50 transition-colors"
        >
          <span>Original text</span>
          <span className="text-zinc-700">{rawOpen ? '▲' : '▼'}</span>
        </button>
        {rawOpen && (
          <pre className="px-4 pb-4 text-[11px] text-zinc-500 font-mono whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
            {item.raw_text}
          </pre>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-zinc-800 px-4 py-2 flex items-center gap-2 bg-zinc-900/30">
        <span className="text-xs text-zinc-600">Saved to library</span>
        <a
          href="/library"
          className="ml-auto text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
        >
          View in Library <ArrowRight className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

export default function InboxPage() {
  const [content, setContent] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<ParsedItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || isAnalyzing) return;

    setIsAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });

      const data = (await res.json()) as { item?: DbItem; error?: string };

      if (!res.ok || data.error) {
        throw new Error(data.error ?? `Server error ${res.status}`);
      }

      if (data.item) {
        setResult(parseItem(data.item));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleClear() {
    setContent('');
    setResult(null);
    setError(null);
    textareaRef.current?.focus();
  }

  const isOllamaError =
    error !== null &&
    (error.includes('ECONNREFUSED') ||
      error.includes('fetch failed') ||
      error.includes('connect') ||
      error.includes('11434'));

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-lg font-semibold text-zinc-100">Inbox</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Paste an article, URL summary, or raw notes. The model will analyze, tag, and save it.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste article text, a URL (with some context), or raw notes here…"
          rows={10}
          disabled={isAnalyzing}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-200 placeholder-zinc-600 resize-y focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60 font-mono leading-relaxed"
          autoFocus
        />
        <div className="flex items-center gap-3">
          <Button
            type="submit"
            variant="primary"
            disabled={!content.trim() || isAnalyzing}
            className="gap-2"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze &amp; Save
              </>
            )}
          </Button>

          {(content || result || error) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}

          {isAnalyzing && (
            <span className="text-xs text-zinc-500 animate-pulse">
              Running inference on {process.env.NEXT_PUBLIC_OLLAMA_MODEL ?? 'local model'}…
            </span>
          )}
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-4 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-red-300">Analysis failed</p>
              <p className="text-xs text-red-400/80 font-mono break-all">{error}</p>
            </div>
          </div>
          {isOllamaError && (
            <div className="pl-6 space-y-1 text-xs text-zinc-400">
              <p className="font-medium text-zinc-300">Ollama is not running. Fix:</p>
              <ol className="list-decimal list-inside space-y-0.5 text-zinc-400">
                <li>
                  Start Ollama:{' '}
                  <code className="font-mono text-zinc-300 bg-zinc-800 px-1 py-0.5 rounded">
                    ollama serve
                  </code>
                </li>
                <li>
                  Pull the model:{' '}
                  <code className="font-mono text-zinc-300 bg-zinc-800 px-1 py-0.5 rounded">
                    ollama pull llama3.1:8b
                  </code>
                </li>
                <li>Refresh this page</li>
              </ol>
            </div>
          )}
        </div>
      )}

      {/* Result */}
      {result && <ResultCard item={result} />}
    </div>
  );
}
