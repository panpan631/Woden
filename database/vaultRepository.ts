/**
 * Knowledge Vault repository — persists VaultItem records using SQLite.
 * Uses the repository pattern, matching workspaceRepository conventions.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";
import type { VaultItem, VaultItemType, VaultSearchOptions, VaultSearchResult } from "../shared/types";
import { runMigrations } from "./migrationRunner";

interface VaultRow {
  id: string;
  title: string;
  type: string;
  pathOrUrl: string;
  tags: string;
  extractedText: string;
  sourcePath: string | null;
  createdAt: string;
  updatedAt: string;
}

interface RepositoryOptions {
  dbPath?: string;
  wasmPath?: string;
}

let sqlRuntime: Promise<SqlJsStatic> | null = null;

function defaultWasmPath(file: string): string {
  return path.join(process.cwd(), "node_modules", "sql.js", "dist", file);
}

function getSqlRuntime(wasmPath?: string): Promise<SqlJsStatic> {
  if (!sqlRuntime) {
    sqlRuntime = initSqlJs({
      locateFile: (file) => wasmPath ?? defaultWasmPath(file)
    });
  }
  return sqlRuntime as Promise<SqlJsStatic>;
}

function rowToVaultItem(row: VaultRow): VaultItem {
  return {
    id: row.id,
    title: row.title,
    type: row.type as VaultItemType,
    pathOrUrl: row.pathOrUrl,
    tags: parseTags(row.tags),
    extractedText: row.extractedText ?? "",
    sourcePath: row.sourcePath ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function parseTags(value: string): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export class VaultRepository {
  private constructor(
    private readonly db: Database,
    private readonly dbPath?: string
  ) {}

  static async open(options: RepositoryOptions = {}): Promise<VaultRepository> {
    const SQL = await getSqlRuntime(options.wasmPath);
    const db =
      options.dbPath && existsSync(options.dbPath)
        ? new SQL.Database(await readFile(options.dbPath))
        : new SQL.Database();

    const repository = new VaultRepository(db, options.dbPath);
    repository.initialize();
    runMigrations(db);
    await repository.persist();
    return repository;
  }

  // ── CRUD ─────────────────────────────────────────────────────────────────────

  async list(): Promise<VaultItem[]> {
    return this.query<VaultRow>(
      "SELECT * FROM vault_items ORDER BY updatedAt DESC, id DESC"
    ).map(rowToVaultItem);
  }

  async get(id: string): Promise<VaultItem | null> {
    const rows = this.query<VaultRow>(
      "SELECT * FROM vault_items WHERE id = ?", [id]
    );
    return rows.length > 0 ? rowToVaultItem(rows[0]) : null;
  }

  async create(item: Omit<VaultItem, "id" | "createdAt" | "updatedAt">): Promise<VaultItem> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    this.db.run(
      `INSERT INTO vault_items
        (id, title, type, pathOrUrl, tags, extractedText, sourcePath, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        item.title,
        item.type,
        item.pathOrUrl,
        JSON.stringify(item.tags),
        item.extractedText ?? "",
        item.sourcePath ?? null,
        now,
        now,
      ]
    );

    await this.persist();
    const created = await this.get(id);
    if (!created) throw new Error("Vault item was not created");
    return created;
  }

  async update(
    id: string,
    data: Partial<Omit<VaultItem, "id" | "createdAt" | "updatedAt">>
  ): Promise<VaultItem> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`Vault item ${id} not found`);

    const now = new Date().toISOString();
    const title = data.title ?? existing.title;
    const type = data.type ?? existing.type;
    const pathOrUrl = data.pathOrUrl ?? existing.pathOrUrl;
    const tags = data.tags ?? existing.tags;
    const extractedText = data.extractedText ?? existing.extractedText;
    const sourcePath = data.sourcePath ?? existing.sourcePath;

    this.db.run(
      `UPDATE vault_items
       SET title = ?, type = ?, pathOrUrl = ?, tags = ?,
           extractedText = ?, sourcePath = ?, updatedAt = ?
       WHERE id = ?`,
      [
        title,
        type,
        pathOrUrl,
        JSON.stringify(tags),
        extractedText,
        sourcePath ?? null,
        now,
        id,
      ]
    );

    await this.persist();
    const updated = await this.get(id);
    if (!updated) throw new Error(`Vault item ${id} not found after update`);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.db.run("DELETE FROM vault_items WHERE id = ?", [id]);
    await this.persist();
  }

  // ── Search ───────────────────────────────────────────────────────────────────

  async search(options: VaultSearchOptions): Promise<VaultSearchResult[]> {
    const query = options.query.trim().toLowerCase();
    const conditions: string[] = [];
    const params: SqlValue[] = [];

    if (query) {
      conditions.push("(LOWER(title) LIKE ? OR LOWER(extractedText) LIKE ? OR LOWER(tags) LIKE ?)");
      const like = `%${query}%`;
      params.push(like, like, like);
    }

    if (options.type) {
      conditions.push("type = ?");
      params.push(options.type);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = options.limit ?? 50;

    const rows = this.query<VaultRow>(
      `SELECT * FROM vault_items ${whereClause} ORDER BY updatedAt DESC LIMIT ?`,
      [...params, limit]
    );

    const items = rows.map(rowToVaultItem);

    // Score and build snippets
    return items.map((item): VaultSearchResult => {
      const snippet = buildSnippet(item, query);
      const score = computeRelevanceScore(item, query);
      return { item, snippet, score };
    }).sort((a, b) => b.score - a.score);
  }

  async searchByTag(tag: string): Promise<VaultItem[]> {
    const rows = this.query<VaultRow>(
      "SELECT * FROM vault_items WHERE tags LIKE ? ORDER BY updatedAt DESC",
      [`%"${tag}"%`]
    );
    return rows.map(rowToVaultItem);
  }

  /**
   * List all unique tags across all vault items.
   */
  async listTags(): Promise<string[]> {
    const rows = this.query<{ tags: string }>(
      "SELECT tags FROM vault_items WHERE tags IS NOT NULL AND tags != '[]'"
    );
    const tagSet = new Set<string>();
    for (const row of rows) {
      const parsed = parseTags(row.tags);
      for (const tag of parsed) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort();
  }

  /**
   * Update only the content (extractedText) of a vault item.
   * Updates updatedAt timestamp automatically.
   */
  async updateContent(id: string, content: string): Promise<VaultItem> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`Vault item ${id} not found`);

    const now = new Date().toISOString();
    this.db.run(
      "UPDATE vault_items SET extractedText = ?, updatedAt = ? WHERE id = ?",
      [content, now, id]
    );
    await this.persist();
    const updated = await this.get(id);
    if (!updated) throw new Error(`Vault item ${id} not found after content update`);
    return updated;
  }

  /**
   * Re-parse a file: update extractedText and title, then bump updatedAt.
   * This is a convenience wrapper that calls update with new parsed data.
   */
  async reparseFile(
    id: string,
    parsedData: { title: string; extractedText: string }
  ): Promise<VaultItem> {
    return this.update(id, {
      title: parsedData.title,
      extractedText: parsedData.extractedText,
    });
  }

  /**
   * Upsert a vault item from a backup with a specific ID and timestamps.
   * Used by Phase 2-D-6 backup restore to preserve original IDs.
   */
  async upsertFromBackup(item: VaultItem): Promise<void> {
    this.db.run(
      `INSERT OR REPLACE INTO vault_items
        (id, title, type, pathOrUrl, tags, extractedText, sourcePath, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.title,
        item.type,
        item.pathOrUrl,
        JSON.stringify(item.tags),
        item.extractedText ?? "",
        item.sourcePath ?? null,
        item.createdAt,
        item.updatedAt,
      ]
    );
    await this.persist();
  }

  /** Phase AI-Chat-Enhanced Sprint 6: Batch-fetch vault items by IDs */
  async getBatch(ids: string[]): Promise<VaultItem[]> {
    if (ids.length === 0) return [];
    const placeholders = ids.map(() => "?").join(", ");
    const rows = this.query<VaultRow>(
      `SELECT * FROM vault_items WHERE id IN (${placeholders})`,
      ids
    );
    return rows.map(rowToVaultItem);
  }

  async close(): Promise<void> {
    await this.persist();
    this.db.close();
  }

  // ── Internal ─────────────────────────────────────────────────────────────────

  private initialize(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS vault_items (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'file',
        pathOrUrl TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        extractedText TEXT NOT NULL DEFAULT '',
        sourcePath TEXT,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      )
    `);

    // Full-text search index (for SQLite FTS5 — enabled if available)
    try {
      this.db.run(`
        CREATE VIRTUAL TABLE IF NOT EXISTS vault_fts USING fts5(
          title, extractedText, tags,
          content='vault_items',
          content_rowid='rowid'
        )
      `);
    } catch {
      // FTS5 may not be available; fall back to LIKE search
    }
  }

  private query<T extends object>(sql: string, params: SqlValue[] = []): T[] {
    const statement = this.db.prepare(sql);
    const rows: T[] = [];
    try {
      statement.bind(params);
      while (statement.step()) {
        rows.push(statement.getAsObject() as T);
      }
    } finally {
      statement.free();
    }
    return rows;
  }

  private async persist(): Promise<void> {
    if (!this.dbPath) return;
    await mkdir(path.dirname(this.dbPath), { recursive: true });
    await writeFile(this.dbPath, Buffer.from(this.db.export()));
  }
}

// ── Scoring helpers ───────────────────────────────────────────────────────────

function buildSnippet(item: VaultItem, query: string): string {
  // Prefer title match
  if (query && item.title.toLowerCase().includes(query)) {
    const idx = item.title.toLowerCase().indexOf(query);
    const start = Math.max(0, idx - 20);
    const end = Math.min(item.title.length, idx + query.length + 40);
    return `...${item.title.slice(start, end)}...`;
  }

  // Fall back to extractedText
  const text = item.extractedText || item.title;
  if (!query) return text.slice(0, 200);

  const idx = text.toLowerCase().indexOf(query);
  if (idx < 0) return text.slice(0, 200);

  const start = Math.max(0, idx - 40);
  const end = Math.min(text.length, idx + query.length + 60);
  return `...${text.slice(start, end)}...`;
}

function computeRelevanceScore(item: VaultItem, query: string): number {
  if (!query) return 1;

  let score = 0;
  const lowerQuery = query.toLowerCase();

  // Title match is highest priority
  if (item.title.toLowerCase().includes(lowerQuery)) {
    score += 10;
    // Exact title match gets extra
    if (item.title.toLowerCase() === lowerQuery) score += 5;
  }

  // Tag match
  if (item.tags.some((t) => t.toLowerCase().includes(lowerQuery))) {
    score += 5;
  }

  // Content match
  if (item.extractedText.toLowerCase().includes(lowerQuery)) {
    score += 3;
  }

  return score;
}