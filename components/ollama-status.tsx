'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

type Status = 'checking' | 'ok' | 'error';

interface HealthData {
  ok: boolean;
  model: string;
  error?: string;
}

export function OllamaStatus() {
  const [status, setStatus] = useState<Status>('checking');
  const [data, setData] = useState<HealthData | null>(null);

  async function check() {
    setStatus('checking');
    try {
      const res = await fetch('/api/health');
      const json = (await res.json()) as HealthData;
      setData(json);
      setStatus(json.ok ? 'ok' : 'error');
    } catch {
      setStatus('error');
      setData({ ok: false, model: '', error: 'Network error reaching /api/health' });
    }
  }

  useEffect(() => {
    check();
    // Re-check every 30 s so the indicator self-heals when Ollama starts
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-1">
      <button
        onClick={check}
        className="flex items-center gap-2 w-full text-left group"
        title="Click to re-check Ollama"
      >
        {status === 'checking' ? (
          <RefreshCw className="h-3 w-3 text-zinc-500 animate-spin" />
        ) : status === 'ok' ? (
          <CheckCircle2 className="h-3 w-3 text-green-500" />
        ) : (
          <XCircle className="h-3 w-3 text-red-500" />
        )}
        <span
          className={cn(
            'text-xs truncate',
            status === 'ok'
              ? 'text-green-400'
              : status === 'error'
              ? 'text-red-400'
              : 'text-zinc-500'
          )}
        >
          {status === 'checking'
            ? 'Checking…'
            : status === 'ok'
            ? data?.model ?? 'Ollama'
            : 'Ollama offline'}
        </span>
      </button>

      {status === 'error' && (
        <p className="text-[10px] text-zinc-600 leading-snug">
          Run{' '}
          <code className="font-mono text-zinc-500">ollama serve</code>
          {' '}then{' '}
          <code className="font-mono text-zinc-500">
            ollama pull {data?.model || 'llama3.1:8b'}
          </code>
        </p>
      )}
    </div>
  );
}
