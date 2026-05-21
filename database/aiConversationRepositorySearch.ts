/**
 * AI Conversation Repository — Search Helpers
 *
 * Phase AI-Chat-Enhanced Sprint 2: Slash Commands + Conversation Search
 *
 * Current implementation uses SQLite LIKE for low-risk MVP.
 * Future optimization may migrate to SQLite FTS5.
 * Do NOT optimize into custom tokenization logic in this phase.
 */

import type { Database } from "sql.js";
import type { ConversationSearchResult } from "../shared/types";
import type { ConversationRow } from "./aiConversationRepositoryTypes";
import { rowToConversation } from "./aiConversationRepositoryMappers";
import { normalizeWorkspaceId } from "./aiConversationRepositoryMappers";

/**
 * Search conversation summaries by matching title or message content.
 *
 * @param db        The SQLite database instance.
 * @param workspaceId  The workspace to scope to, or null for all workspaces.
 * @param query     The search query string.
 * @returns An array of ConversationSearchResult, ordered by isPinned DESC then lastOpenedAt DESC.
 *          Limited to 20 results. Returns empty array if query is empty or blank.
 */
export function searchConversationSummaries(
  db: Database,
  workspaceId: number | null,
  query: string
): ConversationSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const pattern = `%${trimmed}%`;

  // ── 1. Find matching conversations by title ─────────────────────────
  const titleMatchConvIds = new Set<string>();

  let titleSQL: string;
  let titleParams: unknown[];

  if (workspaceId === null) {
    titleSQL = `SELECT id FROM ai_conversations WHERE title LIKE ?`;
    titleParams = [pattern];
  } else {
    const normalizedWsId = normalizeWorkspaceId(workspaceId);
    titleSQL = `SELECT id FROM ai_conversations WHERE workspaceId = ? AND title LIKE ?`;
    titleParams = [normalizedWsId, pattern];
  }

  try {
    const titleRows = queryRowsRaw<{ id: string }>(db, titleSQL, titleParams);
    for (const row of titleRows) {
      titleMatchConvIds.add(row.id);
    }
  } catch {
    // Silently ignore — if schema changed or query fails, fall through to message search
  }

  // ── 2. Find matching messages ─────────────────────────────────────
  let msgSQL: string;
  let msgParams: unknown[];

  if (workspaceId === null) {
    msgSQL = `
      SELECT m.conversationId, m.content
      FROM ai_conversation_messages m
      WHERE m.content LIKE ?
      ORDER BY m.createdAt ASC
    `;
    msgParams = [pattern];
  } else {
    const normalizedWsId = normalizeWorkspaceId(workspaceId);
    msgSQL = `
      SELECT m.conversationId, m.content
      FROM ai_conversation_messages m
      JOIN ai_conversations c ON c.id = m.conversationId
      WHERE c.workspaceId = ? AND m.content LIKE ?
      ORDER BY m.createdAt ASC
    `;
    msgParams = [normalizedWsId, pattern];
  }

  interface MsgRow {
    conversationId: string;
    content: string;
  }

  let msgRows: MsgRow[] = [];
  try {
    msgRows = queryRowsRaw<MsgRow>(db, msgSQL, msgParams);
  } catch {
    // Silently ignore
  }

  // ── 3. Collect all matching conversation IDs + first snippet + count
  const convMeta = new Map<
    string,
    { snippet: string; matchCount: number }
  >();

  for (const row of msgRows) {
    const existing = convMeta.get(row.conversationId);
    if (existing) {
      existing.matchCount += 1;
    } else {
      convMeta.set(row.conversationId, {
        snippet: truncateSnippet(row.content, 120),
        matchCount: 1,
      });
    }
  }

  // Title-only matches (no matching messages)
  for (const convId of titleMatchConvIds) {
    if (!convMeta.has(convId)) {
      convMeta.set(convId, { snippet: "", matchCount: 0 });
    }
  }

  // ── 4. Fetch conversation rows for all matched IDs ─────────────────
  const allIds = Array.from(convMeta.keys());
  if (allIds.length === 0) return [];

  // Fetch all matched conversations (we'll order in-memory)
  const convRowsSQL = `
    SELECT * FROM ai_conversations
    WHERE id IN (${allIds.map(() => "?").join(",")})
  `;
  const convRows = queryRowsRaw<ConversationRow>(db, convRowsSQL, allIds);

  // ── 5. Assemble results ────────────────────────────────────────────
  const results: ConversationSearchResult[] = [];

  for (const row of convRows) {
    const conv = rowToConversation(row);
    const meta = convMeta.get(row.id);
    if (!meta) continue;

    results.push({
      conversationId: conv.id,
      title: conv.title,
      workspaceId: conv.workspaceId,
      isPinned: conv.isPinned ?? false,
      lastOpenedAt: conv.lastOpenedAt,
      snippet: meta.snippet,
      matchCount: meta.matchCount,
    });
  }

  // ── 6. Sort: isPinned DESC, then lastOpenedAt DESC ─────────────────
  results.sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    return b.lastOpenedAt.localeCompare(a.lastOpenedAt);
  });

  // ── 7. Limit to 20 ─────────────────────────────────────────────────
  return results.slice(0, 20);
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function truncateSnippet(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  // Try to break at a word boundary
  const trimmed = text.slice(0, maxChars);
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace > maxChars * 0.6) {
    return trimmed.slice(0, lastSpace) + "…";
  }
  return trimmed + "…";
}

function queryRowsRaw<T extends object>(
  db: Database,
  sql: string,
  params: unknown[]
): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params as Parameters<typeof stmt.bind>[0]);
    const rows: T[] = [];
    while (stmt.step()) {
      const cols = stmt.getColumnNames();
      const values = stmt.get();
      const obj: Record<string, unknown> = {};
      for (let i = 0; i < cols.length; i++) {
        obj[cols[i]] = values[i];
      }
      rows.push(obj as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}