export const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';

export const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ?? 'llama3.1:8b';

// ─── Health check ─────────────────────────────────────────────────────────────

export async function checkOllamaHealth(): Promise<{
  ok: boolean;
  model: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) {
      return {
        ok: false,
        model: OLLAMA_MODEL,
        error: `Ollama responded with HTTP ${res.status}`,
      };
    }
    return { ok: true, model: OLLAMA_MODEL };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, model: OLLAMA_MODEL, error: msg };
  }
}

// ─── JSON generation ──────────────────────────────────────────────────────────

/**
 * Send a prompt to Ollama and parse the response as JSON.
 * Uses format:"json" so the model is constrained to output valid JSON.
 * Falls back to extracting a {...} block on parse failure.
 */
export async function generateJSON<T>(prompt: string): Promise<T> {
  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: [{ role: 'user', content: prompt }],
      format: 'json',
      stream: false,
      options: { temperature: 0.1 },
    }),
    signal: AbortSignal.timeout(180_000), // 3-min timeout for slow hardware
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const raw = data.message?.content ?? '';

  // Primary parse
  try {
    return JSON.parse(raw) as T;
  } catch {
    // Repair: find the outermost {...} block
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        // fall through
      }
    }
    throw new Error(
      `Could not parse JSON from model response. Raw (first 400 chars):\n${raw.slice(0, 400)}`
    );
  }
}

// ─── Streaming generation ─────────────────────────────────────────────────────

/**
 * Send a prompt to Ollama and return the raw HTTP Response with a streaming
 * NDJSON body. Callers must read `response.body` as a ReadableStream.
 */
export async function generateStream(prompt: string): Promise<Response> {
  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: [{ role: 'user', content: prompt }],
      stream: true,
      options: { temperature: 0.7 },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama error ${res.status}: ${text}`);
  }

  return res;
}
