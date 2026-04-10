'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Trash2, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, RelevanceDots } from '@/components/ui/badge';
import type { DbItem } from '@/lib/db';
import { CATEGORIES } from '@/lib/prompts';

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

function ItemCard({
  item,
  onDelete,
}: {
  item: ParsedItem;
  onDelete: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirm(`Delete "${item.title}"?`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/items/${item.id}`, { method: 'DELETE' });
      onDelete(item.id);
    } catch {
      setDeleting(false);
    }
  }

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 overflow-hidden hover:border-zinc-700 transition-colors">
      {/* Compact row */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-4 py-3 space-y-1.5 hover:bg-zinc-800/30 transition-colors"
      >
        <div className="flex items-start gap-3">
          <span className="flex-1 text-sm font-medium text-zinc-100 leading-snug">
            {item.title}
          </span>
          <RelevanceDots value={item.action_relevance} />
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-zinc-600 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-600 shrink-0" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
          {item.source && (
            <span className="text-zinc-400 font-medium">{item.source}</span>
          )}
          {item.source && <span>·</span>}
          <span>{new Date(item.created_at).toLocaleDateString()}</span>
          <span>·</span>
          <Badge variant="category" category={item.category}>{item.category}</Badge>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
          {item.why_it_matters}
        </p>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-zinc-800">
          {/* Summary */}
          <div className="px-4 py-3 space-y-1">
            <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Summary</p>
            <p className="text-sm text-zinc-300 leading-relaxed">{item.summary}</p>
          </div>

          {/* Key Claims */}
          {item.key_claims.length > 0 && (
            <div className="border-t border-zinc-800/60 px-4 py-3 space-y-1.5">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
                Key Claims
              </p>
              <ul className="space-y-1">
                {item.key_claims.map((claim, i) => (
                  <li key={i} className="flex gap-2 text-xs text-zinc-300">
                    <span className="text-zinc-600 shrink-0 mt-0.5">·</span>
                    <span>{claim}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tags + Actions */}
          <div className="border-t border-zinc-800/60 px-4 py-3 flex items-center gap-2 flex-wrap">
            {item.tags.map((tag) => (
              <Badge key={tag} variant="tag">{tag}</Badge>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-zinc-600">#{item.id}</span>
              <Button
                variant="destructive"
                size="icon-sm"
                onClick={handleDelete}
                disabled={deleting}
                title="Delete item"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LibraryPage() {
  const [items, setItems] = useState<ParsedItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('date_desc');
  const [relevanceMin, setRelevanceMin] = useState(1);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    if (relevanceMin > 1) params.set('relevance_min', String(relevanceMin));

    try {
      const res = await fetch(`/api/items?${params}`);
      const data = (await res.json()) as { items?: DbItem[]; total?: number };
      setItems((data.items ?? []).map(parseItem));
      setTotal(data.total ?? 0);
    } catch {
      /* silently fail */
    } finally {
      setLoading(false);
    }
  }, [search, category, sort, relevanceMin]);

  useEffect(() => {
    const t = setTimeout(fetchItems, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [fetchItems, search]);

  function handleDelete(id: number) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setTotal((prev) => prev - 1);
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Library</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {total} item{total !== 1 ? 's' : ''} saved
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none" />
          <input
            type="text"
            placeholder="Search titles and summaries…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-zinc-500" />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 px-3 text-sm rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={relevanceMin}
          onChange={(e) => setRelevanceMin(Number(e.target.value))}
          className="h-9 px-3 text-sm rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value={1}>Any relevance</option>
          <option value={3}>≥ 3</option>
          <option value={4}>≥ 4</option>
          <option value={5}>5 only</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-9 px-3 text-sm rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="date_desc">Newest first</option>
          <option value="relevance_desc">Highest relevance</option>
        </select>
      </div>

      {/* Item list */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-lg bg-zinc-900/50 border border-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center text-zinc-600">
          {total === 0 ? (
            <p>
              No items yet.{' '}
              <a href="/inbox" className="text-blue-400 hover:underline">
                Add something from Inbox
              </a>
              .
            </p>
          ) : (
            <p>No items match the current filters.</p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onDelete={handleDelete} />
          ))}
          {items.length === 200 && (
            <p className="text-center text-xs text-zinc-600 py-2">
              Showing first 200 items. Refine your search to see more.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
