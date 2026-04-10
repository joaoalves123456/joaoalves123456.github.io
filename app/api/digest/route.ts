import { getDb, type DbItem } from '@/lib/db';
import { generateStream } from '@/lib/llm';
import { buildDigestPrompt } from '@/lib/prompts';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const db = getDb();

    // Items from the last 7 days
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const items = db
      .prepare(
        'SELECT * FROM items WHERE created_at > ? ORDER BY action_relevance DESC, created_at DESC'
      )
      .all(weekAgo) as DbItem[];

    if (items.length === 0) {
      return Response.json(
        { error: 'No items in the last 7 days. Add some articles first.' },
        { status: 400 }
      );
    }

    const prompt = buildDigestPrompt(
      items.map((item) => ({
        title: item.title,
        summary: item.summary,
        category: item.category,
        why_it_matters: item.why_it_matters,
        created_at: item.created_at,
      }))
    );

    const ollamaRes = await generateStream(prompt);

    // Accumulate content while streaming to client; save when done
    let fullContent = '';
    const weekStart = weekAgo.slice(0, 10);
    const weekEnd = new Date().toISOString().slice(0, 10);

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
                const data = JSON.parse(line) as {
                  message?: { content?: string };
                  done?: boolean;
                };
                const chunk = data.message?.content ?? '';
                if (chunk) {
                  fullContent += chunk;
                  controller.enqueue(encoder.encode(chunk));
                }
              } catch {
                // malformed NDJSON line — skip
              }
            }
          }

          // Flush remaining buffer
          if (buffer.trim()) {
            try {
              const data = JSON.parse(buffer) as { message?: { content?: string } };
              const chunk = data.message?.content ?? '';
              if (chunk) {
                fullContent += chunk;
                controller.enqueue(encoder.encode(chunk));
              }
            } catch { /* ok */ }
          }
        } finally {
          // Save completed digest to SQLite
          if (fullContent.trim()) {
            try {
              db.prepare(
                'INSERT INTO digests (content, week_start, week_end) VALUES (?, ?, ?)'
              ).run(fullContent, weekStart, weekEnd);
            } catch (e) {
              console.error('[digest] Failed to save:', e);
            }
          }
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Item-Count': String(items.length),
        'Cache-Control': 'no-cache',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/digest]', message);
    return Response.json({ error: message }, { status: 500 });
  }
}

// Return the most recent cached digest
export async function GET() {
  try {
    const db = getDb();
    const digest = db
      .prepare('SELECT * FROM digests ORDER BY created_at DESC LIMIT 1')
      .get();

    const itemCount = (
      db.prepare('SELECT COUNT(*) as count FROM items').get() as { count: number }
    ).count;

    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const recentCount = (
      db
        .prepare('SELECT COUNT(*) as count FROM items WHERE created_at > ?')
        .get(weekAgo) as { count: number }
    ).count;

    return Response.json({ digest: digest ?? null, itemCount, recentCount });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}
