// ─── Shared types ─────────────────────────────────────────────────────────────

export type Category =
  | 'AI Capability'
  | 'AI Safety'
  | 'Cybersecurity'
  | 'Policy'
  | 'Economic'
  | 'Other';

export const CATEGORIES: Category[] = [
  'AI Capability',
  'AI Safety',
  'Cybersecurity',
  'Policy',
  'Economic',
  'Other',
];

export interface IngestResult {
  title: string;
  source: string;
  summary: string;
  key_claims: string[];
  category: Category;
  tags: string[];
  action_relevance: number; // integer 1–5
  why_it_matters: string;
}

// ─── Ingest prompt ────────────────────────────────────────────────────────────

export function buildIngestPrompt(content: string): string {
  return `You are an intelligence analyst tracking AI safety, cybersecurity, and AI policy developments.

Analyze the text below and return a single JSON object with EXACTLY these fields:

{
  "title": "<concise title — infer one if the text has none>",
  "source": "<publication, author, or domain, e.g. Anthropic Blog, CISA, Krebs on Security, Twitter>",
  "summary": "<3-5 sentence summary covering what this says and why it matters>",
  "key_claims": ["<specific claim, finding, or data point>", ...],
  "category": "<MUST be exactly one of: AI Capability | AI Safety | Cybersecurity | Policy | Economic | Other>",
  "tags": ["<lowercase-hyphenated topic tag>", ...],
  "action_relevance": <integer from 1 to 5>,
  "why_it_matters": "<single sentence on the broader significance>"
}

Rules:
- key_claims: 3 to 7 items, each a specific verifiable claim from the text
- tags: 3 to 8 lowercase, hyphen-separated strings (e.g. "frontier-models", "jailbreaks", "executive-order", "cvss-score")
- action_relevance: 1 = background awareness, 2 = notable, 3 = worth tracking, 4 = important, 5 = act on this now
- Return ONLY valid JSON. No markdown fences. No commentary before or after. No trailing commas.

TEXT TO ANALYZE:
${content}`;
}

// ─── Digest prompt ────────────────────────────────────────────────────────────

export interface DigestItem {
  title: string;
  summary: string;
  category: string;
  why_it_matters: string;
  created_at: string;
}

export function buildDigestPrompt(items: DigestItem[]): string {
  const entries = items
    .map(
      (item, i) =>
        `[${i + 1}] ${item.title}\n` +
        `    Category: ${item.category} · Date: ${item.created_at.slice(0, 10)}\n` +
        `    Summary: ${item.summary}\n` +
        `    Why it matters: ${item.why_it_matters}`
    )
    .join('\n\n');

  return `You are writing a weekly intelligence brief for a practitioner in AI safety, cybersecurity, and AI policy.

Here are ${items.length} items saved in the past 7 days:

${entries}

Write a tight, actionable digest using exactly these four sections. Use markdown headers.

## Themes This Week
Identify 2-4 major themes or through-lines across the items. Be specific — name the models, organizations, or policy mechanisms involved.

## What Changed
What is genuinely new compared to prior understanding? What shifted this week? Focus on signal, not noise.

## What You Should Do This Week
Give 3-5 concrete, specific action items for a practitioner in AI safety or cybersecurity. Examples: read a specific paper, follow up on a story, test a mitigation, update a threat model.

## Items to Watch
Flag 2-3 threads or stories that deserve follow-up next week and explain why.

Style: dense, direct prose. Practitioner audience. No fluff, no hedging. Cite item numbers like [3] when referencing specific items.`;
}

// ─── Ask prompt ───────────────────────────────────────────────────────────────

export interface AskContextItem {
  id: number;
  title: string;
  summary: string;
  key_claims: string; // JSON string
  category: string;
  tags: string;       // JSON string
  created_at: string;
}

export function buildAskPrompt(
  question: string,
  items: AskContextItem[]
): string {
  const context = items
    .map((item) => {
      let claims: string[] = [];
      let tags: string[] = [];
      try { claims = JSON.parse(item.key_claims) as string[]; } catch { /* ok */ }
      try { tags = JSON.parse(item.tags) as string[]; } catch { /* ok */ }

      return (
        `[Item #${item.id}: "${item.title}"]\n` +
        `  Category: ${item.category} | Date: ${item.created_at.slice(0, 10)} | Tags: ${tags.join(', ')}\n` +
        `  Summary: ${item.summary}\n` +
        `  Key claims:\n${claims.map((c) => `    • ${c}`).join('\n')}`
      );
    })
    .join('\n\n─────\n\n');

  return `You are an analyst answering questions using a personal intelligence database.

QUESTION: ${question}

CONTEXT — RETRIEVED ITEMS:
${context}

Instructions:
- Answer the question directly and concisely.
- Cite items using [Item #N] when drawing on specific content.
- If multiple items are relevant, synthesize across them.
- If the context doesn't fully answer the question, say so explicitly.
- Keep your answer to 3-5 paragraphs maximum.`;
}
