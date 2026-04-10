import { getDb, type DbItem } from '@/lib/db';
import { generateStream } from '@/lib/llm';
import { buildAskPrompt } from '@/lib/prompts';

export const dynamic = 'force-dynamic';

function retrieveItems(db: ReturnType<typeof getDb>, question: string): DbItem[] {
  // Extract meaningful keywords (>3 chars, no stop words)
  const stopWords = new Set(['what', 'when', 'where', 'which', 'that', 'this', 'with', 'have', 'from', 'they', 'been', 'were', 'their', 'about', 'would', 'there', 'could']);
  const keywords = question
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 3 && !stopWords.has(w))
    .slice(0, 6);

  if (keywords.length > 0) {
    const conditions = keywords
      .map(() => '(LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(key_claims) LIKE ? OR LOWER(tags) LIKE ?)')
      .join(' OR ');
    const params = keywords.flatMap((k) => [`%${k}%`, `%${k}%`, `%${k}%`, `%${k}%`]);

    const results = db
      .prepare(
        `SELECT * FROM items WHERE ${conditions}
         ORDER BY action_relevance DESC, created_at DESC LIMIT 8`
      )
      .all(...params) as DbItem[];

    if (results.length > 0) return results;
  }

  // Fallback: return highest-relevance recent items
  return db
    .prepare('SELECT * FROM items ORDER BY action_relevance DESC, created_at DESC LIMIT 5')
    .all() as DbItem[];
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { question?: string };
    const question = body.question?.trim();

    if (!question) {
      return Response.json({ error: 'question is required' }, { status: 400 });
    }

    const db = getDb();
    const total = (db.prepare('SELECT COUNT(*) as count FROM items').get() as { count: number }).count;

    if (total === 0) {
      return Response.json(
        { error: 'No items in the library yet. Add some articles first.' },
        { status: 400 }
      );
    }

    const contextItems = retrieveItems(db, question);
    const prompt = buildAskPrompt(question, contextItems);
    const ollamaRes = await generateStream(prompt);

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        const reader = ollamaRes.body!.getReader();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
              if (!line.trim()) continue;
              try {
                const data = JSON.parse(line) as { message?: { content?: string } };
                const chunk = data.message?.content ?? '';
                if (chunk) controller.enqueue(encoder.encode(chunk));
              } catch { /* skip */ }
            }
          }

          if (buffer.trim()) {
            try {
              const data = JSON.parse(buffer) as { message?: { content?: string } };
              const chunk = data.message?.content ?? '';
              if (chunk) controller.enqueue(encoder.encode(chunk));
            } catch { /* ok */ }
          }
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Retrieved-Count': String(contextItems.length),
        'Cache-Control': 'no-cache',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/ask]', message);
    return Response.json({ error: message }, { status: 500 });
  }
}
