import { checkOllamaHealth } from '@/lib/llm';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await checkOllamaHealth();
  return Response.json(result, { status: result.ok ? 200 : 503 });
}
