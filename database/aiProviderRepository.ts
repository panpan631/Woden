import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";
import type { AiSettings } from "../shared/types";

export type AiProviderKind =
  | "deepseek"
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "ollama"
  | "azure"
  | "custom";

export interface AiProviderRecord {
  id: string;
  name: string;
  provider: AiProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  isActive: boolean;
  isBuiltIn: boolean;
  createdAt: string;
}

interface AiProviderRow extends Omit<AiProviderRecord, "isActive" | "isBuiltIn"> {
  isActive: number;
  isBuiltIn: number;
}

interface CreateProviderInput {
  name: string;
  provider: AiProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
}

let db: Database | null = null;
let dbPath: string | undefined;
let sqlRuntime: Promise<SqlJsStatic> | null = null;

function defaultWasmPath(file: string): string {
  return path.join(process.cwd(), "node_modules", "sql.js", "dist", file);
}

function getSqlRuntime(wasmPath?: string): Promise<SqlJsStatic> {
  if (!sqlRuntime) {
    sqlRuntime = initSqlJs({ locateFile: (file) => wasmPath ?? defaultWasmPath(file) });
  }
  return sqlRuntime;
}

function requireDb(): Database {
  if (!db) throw new Error("aiProviderRepository not opened. Call open() first.");
  return db;
}

function query<T extends object>(sql: string, params: SqlValue[] = []): T[] {
  const stmt = requireDb().prepare(sql);
  const rows: T[] = [];
  try {
    stmt.bind(params);
    while (stmt.step()) rows.push(stmt.getAsObject() as T);
  } finally {
    stmt.free();
  }
  return rows;
}

function rowToProvider(row: AiProviderRow): AiProviderRecord {
  return {
    ...row,
    provider: row.provider as AiProviderKind,
    isActive: row.isActive === 1,
    isBuiltIn: row.isBuiltIn === 1,
  };
}

function persist(): void {
  if (!dbPath || !db) return;
  mkdirSync(path.dirname(dbPath), { recursive: true });
  writeFileSync(dbPath, Buffer.from(db.export()));
}

function seedDeepSeek(): void {
  const existing = query<{ id: string }>("SELECT id FROM ai_providers WHERE id = ?", ["deepseek-default"]);
  if (existing.length > 0) return;
  const now = new Date().toISOString();
  requireDb().run(
    `INSERT INTO ai_providers
      (id, name, provider, baseUrl, apiKey, model, isActive, isBuiltIn, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)`,
    ["deepseek-default", "DeepSeek", "deepseek", "https://api.deepseek.com", "", "deepseek-chat", now],
  );
}

export async function open(options: { dbPath?: string; wasmPath?: string } = {}): Promise<void> {
  if (db) return;
  dbPath = options.dbPath;
  const SQL = await getSqlRuntime(options.wasmPath);
  db = options.dbPath && existsSync(options.dbPath)
    ? new SQL.Database(await readFile(options.dbPath))
    : new SQL.Database();
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_providers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider TEXT NOT NULL,
      baseUrl TEXT NOT NULL,
      apiKey TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL,
      isActive INTEGER NOT NULL DEFAULT 0,
      isBuiltIn INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    )
  `);
  seedDeepSeek();
  persist();
}

export function close(): void {
  if (!db) return;
  db.close();
  db = null;
  dbPath = undefined;
}

export function listProviders(): AiProviderRecord[] {
  return query<AiProviderRow>("SELECT * FROM ai_providers ORDER BY isActive DESC, createdAt ASC").map(rowToProvider);
}

export function getProvider(id: string): AiProviderRecord | null {
  const rows = query<AiProviderRow>("SELECT * FROM ai_providers WHERE id = ?", [id]);
  return rows[0] ? rowToProvider(rows[0]) : null;
}

export function getActiveProvider(): AiProviderRecord | null {
  const rows = query<AiProviderRow>("SELECT * FROM ai_providers WHERE isActive = 1 LIMIT 1");
  return rows[0] ? rowToProvider(rows[0]) : null;
}

export function createProvider(input: CreateProviderInput): AiProviderRecord {
  const id = `provider-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  requireDb().run(
    `INSERT INTO ai_providers
      (id, name, provider, baseUrl, apiKey, model, isActive, isBuiltIn, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
    [id, input.name, input.provider, input.baseUrl, input.apiKey, input.model, now],
  );
  persist();
  return getProvider(id)!;
}

export function updateProvider(id: string, data: Partial<CreateProviderInput>): AiProviderRecord | null {
  const existing = getProvider(id);
  if (!existing) return null;
  requireDb().run(
    `UPDATE ai_providers SET name = ?, provider = ?, baseUrl = ?, apiKey = ?, model = ? WHERE id = ?`,
    [
      data.name ?? existing.name,
      data.provider ?? existing.provider,
      data.baseUrl ?? existing.baseUrl,
      data.apiKey ?? existing.apiKey,
      data.model ?? existing.model,
      id,
    ],
  );
  persist();
  return getProvider(id);
}

export function setActiveProvider(id: string): AiProviderRecord | null {
  const existing = getProvider(id);
  if (!existing) return null;
  const d = requireDb();
  d.run("UPDATE ai_providers SET isActive = 0");
  d.run("UPDATE ai_providers SET isActive = 1 WHERE id = ?", [id]);
  persist();
  return getProvider(id);
}

export function deleteProvider(id: string): boolean {
  const existing = getProvider(id);
  if (!existing || existing.isBuiltIn) return false;
  requireDb().run("DELETE FROM ai_providers WHERE id = ?", [id]);
  persist();
  return true;
}

export function clearCustom(): void {
  requireDb().run("DELETE FROM ai_providers WHERE isBuiltIn = 0");
  persist();
}

export function migrateLegacySettings(settings: AiSettings): AiProviderRecord | null {
  const active = getActiveProvider();
  if (!active) return null;
  if (!settings.apiKey && !settings.baseUrl && !settings.model) return active;
  return updateProvider(active.id, {
    apiKey: settings.apiKey || active.apiKey,
    baseUrl: settings.baseUrl || active.baseUrl,
    model: settings.model || active.model,
  });
}
