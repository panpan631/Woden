/**
 * Vault Indexer — full-text indexing and search for Knowledge Vault items.
 * Uses a simple inverted index for fast keyword search across thousands of documents.
 * All data remains local; no third-party services involved.
 */

import type { VaultItem } from "../../shared/types";

// ── Types ─────────────────────────────────────────────────────────────────────

interface IndexEntry {
  /** Item IDs that contain this term */
  ids: Set<string>;
  /** Number of occurrences across all matching items */
  frequency: number;
}

export interface SearchResult {
  item: VaultItem;
  /** Number of matched terms */
  relevanceScore: number;
  /** Excerpts of matching content (max 3) */
  excerpts: string[];
}

export interface FullTextIndex {
  /** term → IndexEntry */
  terms: Map<string, IndexEntry>;
  /** Total number of indexed items */
  itemCount: number;
  /** When the index was last rebuilt */
  lastIndexedAt: number;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const MIN_TERM_LENGTH = 2;
const MAX_EXCERPT_LENGTH = 120;
const MAX_EXCERPTS = 3;

// Token separator pattern (Chinese + English)
const TOKEN_SEPARATOR = /[\s,，。、；;：:！!？?（）()\[\]【】{}<>《》"''""…—·•\n\r\t]+/g;

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Create a new empty full-text index.
 */
export function createEmptyIndex(): FullTextIndex {
  return {
    terms: new Map(),
    itemCount: 0,
    lastIndexedAt: 0,
  };
}

/**
 * Build a full-text index from a list of vault items.
 * Indexes: title, tags, extractedText
 */
export function buildIndex(items: VaultItem[]): FullTextIndex {
  const index = createEmptyIndex();

  for (const item of items) {
    indexItem(index, item);
  }

  index.lastIndexedAt = Date.now();
  return index;
}

/**
 * Add a single item to an existing index.
 */
export function indexItem(index: FullTextIndex, item: VaultItem): void {
  const textToIndex = [
    item.title,
    ...(item.tags ?? []),
    item.extractedText ?? "",
  ].join(" ");

  const terms = tokenize(textToIndex);
  const seen = new Set<string>();

  for (const term of terms) {
    if (term.length < MIN_TERM_LENGTH) continue;

    if (!index.terms.has(term)) {
      index.terms.set(term, { ids: new Set(), frequency: 0 });
    }

    const entry = index.terms.get(term)!;
    entry.frequency++;

    if (!seen.has(term)) {
      entry.ids.add(item.id);
      seen.add(term);
    }
  }

  index.itemCount = index.terms.size > 0
    ? new Set([...index.terms.values()].flatMap((e) => [...e.ids])).size
    : 0;
}

/**
 * Search the index for items matching a query string.
 * Returns results sorted by relevance (descending).
 */
export function searchIndex(
  index: FullTextIndex,
  items: VaultItem[],
  query: string
): SearchResult[] {
  if (!query.trim()) return [];

  const queryTerms = tokenize(query).filter((t) => t.length >= MIN_TERM_LENGTH);
  if (queryTerms.length === 0) return [];

  // Map item ID → matched term count
  const matchMap = new Map<string, Set<string>>();

  for (const term of queryTerms) {
    const entry = index.terms.get(term);
    if (!entry) continue;

    for (const id of entry.ids) {
      if (!matchMap.has(id)) matchMap.set(id, new Set());
      matchMap.get(id)!.add(term);
    }
  }

  // Build results
  const results: SearchResult[] = [];
  const itemMap = new Map<string, VaultItem>(items.map((item) => [item.id, item]));

  for (const [id, matchedTerms] of matchMap) {
    const item = itemMap.get(id);
    if (!item) continue;

    results.push({
      item,
      relevanceScore: matchedTerms.size,
      excerpts: generateExcerpts(item, [...matchedTerms]),
    });
  }

  // Sort by relevance descending, then by updatedAt descending
  results.sort((a, b) => {
    if (a.relevanceScore !== b.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return new Date(b.item.updatedAt ?? 0).getTime() - new Date(a.item.updatedAt ?? 0).getTime();
  });

  return results;
}

/**
 * Retrieve top-N relevant documents for a query, for AI context injection.
 */
export function retrieveForAI(
  index: FullTextIndex,
  items: VaultItem[],
  query: string,
  maxResults = 5
): { title: string; excerpt: string }[] {
  const results = searchIndex(index, items, query);
  return results.slice(0, maxResults).map((r) => ({
    title: r.item.title,
    excerpt: r.excerpts[0] ?? "",
  }));
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Tokenize text into searchable terms.
 * Handles both Chinese (character-level) and English (word-level).
 */
function tokenize(text: string): string[] {
  const lower = text.toLowerCase();

  // Split on separators
  const tokens = lower.split(TOKEN_SEPARATOR).filter(Boolean);

  // For Chinese text, also add individual characters as tokens
  const chineseChars = lower.match(/[\u4e00-\u9fff]/g);
  if (chineseChars) {
    tokens.push(...chineseChars);
  }

  // Deduplicate and filter
  return [...new Set(tokens)].filter((t) => t.length >= MIN_TERM_LENGTH);
}

/**
 * Generate short excerpts from an item showing matched terms in context.
 */
function generateExcerpts(item: VaultItem, matchedTerms: string[]): string[] {
  const sourceText = [
    item.title,
    item.extractedText ?? "",
  ].join(" ");

  const excerpts: string[] = [];

  // Try to find context around each matched term
  for (const term of matchedTerms) {
    if (excerpts.length >= MAX_EXCERPTS) break;

    const idx = sourceText.toLowerCase().indexOf(term.toLowerCase());
    if (idx === -1) continue;

    // Extract surrounding context
    const start = Math.max(0, idx - 40);
    const end = Math.min(sourceText.length, idx + term.length + 40);

    let excerpt = sourceText.slice(start, end).trim();

    if (start > 0) excerpt = `...${excerpt}`;
    if (end < sourceText.length) excerpt = `${excerpt}...`;

    // Avoid duplicate excerpts
    if (!excerpts.includes(excerpt)) {
      excerpts.push(excerpt);
    }
  }

  return excerpts;
}
