import { getDb } from '@/lib/db';
import { generateJSON } from '@/lib/llm';
import { buildIngestPrompt, type IngestResult, CATEGORIES } from '@/lib/prompts';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { content?: string };
    const content = body.content?.trim();

    if (!content) {
      return Response.json(
        { error: 'content is required' },
        { status: 400 }
      );
    }

    // ── Run LLM analysis ──────────────────────────────────────────────────────
    const prompt = buildIngestPrompt(content);
    const result = await generateJSON<IngestResult>(prompt);

    // ── Sanitise / validate LLM output ────────────────────────────────────────
    const category = CATEGORIES.includes(result.category)
      ? result.category
      : 'Other';

    const actionRelevance = Math.min(
      5,
      Math.max(1, Math.round(Number(result.action_relevance) || 3))
    );

    const keyClaims = Array.isArray(result.key_claims)
      ? result.key_claims.filter((c) => typeof c === 'string')
      : [];

    const tags = Array.isArray(result.tags)
      ? result.tags.filter((t) => typeof t === 'string').map((t) => t.toLowerCase())
      : [];

    // ── Persist to SQLite ─────────────────────────────────────────────────────
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO items
          (raw_text, title, source, summary, key_claims, category, tags, action_relevance, why_it_matters)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        content,
        result.title || 'Untitled',
        result.source || '',
        result.summary || '',
        JSON.stringify(keyClaims),
        category,
        JSON.stringify(tags),
        actionRelevance,
        result.why_it_matters || ''
      );

    const item = db
      .prepare('SELECT * FROM items WHERE id = ?')
      .get(info.lastInsertRowid);

    return Response.json({ item }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/ingest]', message);
    return Response.json({ error: message }, { status: 500 });
  }
}
