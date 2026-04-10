import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const category = searchParams.get('category') ?? '';
    const tag = searchParams.get('tag') ?? '';
    const search = searchParams.get('search') ?? '';
    const sort = searchParams.get('sort') ?? 'date_desc';
    const relevanceMin = Math.max(1, parseInt(searchParams.get('relevance_min') ?? '1', 10));

    const db = getDb();

    let sql = 'SELECT * FROM items WHERE action_relevance >= ?';
    const params: (string | number)[] = [relevanceMin];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (tag) {
      // tags column is a JSON array; use LIKE for simple substring match
      sql += ' AND tags LIKE ?';
      params.push(`%"${tag}"%`);
    }

    if (search) {
      sql += ' AND (title LIKE ? OR summary LIKE ? OR why_it_matters LIKE ?)';
      const q = `%${search}%`;
      params.push(q, q, q);
    }

    if (sort === 'relevance_desc') {
      sql += ' ORDER BY action_relevance DESC, created_at DESC';
    } else {
      sql += ' ORDER BY created_at DESC';
    }

    sql += ' LIMIT 200';

    const items = db.prepare(sql).all(...params);
    const total = (db.prepare('SELECT COUNT(*) as count FROM items').get() as { count: number }).count;

    return Response.json({ items, total });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[GET /api/items]', message);
    return Response.json({ error: message }, { status: 500 });
  }
}
