import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id, 10);
    if (isNaN(id)) {
      return Response.json({ error: 'Invalid id' }, { status: 400 });
    }

    const db = getDb();
    const info = db.prepare('DELETE FROM items WHERE id = ?').run(id);

    if (info.changes === 0) {
      return Response.json({ error: 'Item not found' }, { status: 404 });
    }

    return Response.json({ deleted: id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id, 10);
    if (isNaN(id)) {
      return Response.json({ error: 'Invalid id' }, { status: 400 });
    }

    const db = getDb();
    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(id);

    if (!item) {
      return Response.json({ error: 'Item not found' }, { status: 404 });
    }

    return Response.json({ item });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}
