/**
 * Skill project repository — persists skill project/tab data using SQLite.
 * Each project corresponds to a tab in the skill viewer (multi-tab).
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";

interface SkillProjectRow {
  id: string;
  skillId: string;
  tabLabel: string;
  modeId: string;
  formData: string;
  aiAnalysis: string | null;
  lastUsedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SkillProjectRecord {
  id: string;
  skillId: string;
  tabLabel: string;
  modeId: string;
  formData: string;
  aiAnalysis: string | null;
  lastUsedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Module-level singletons ──────────────────────────────────────────────────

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

function persist(): void {
  if (!dbPath || !db) return;
  mkdirSync(path.dirname(dbPath), { recursive: true });
  writeFileSync(dbPath, Buffer.from(db.export()));
}

// ── Exported async lifecycle ─────────────────────────────────────────────────

export async function open(options: { dbPath?: string; wasmPath?: string } = {}): Promise<void> {
  if (db) return;
  dbPath = options.dbPath;
  const SQL = await getSqlRuntime(options.wasmPath);
  db = options.dbPath && existsSync(options.dbPath)
    ? new SQL.Database(await readFile(options.dbPath))
    : new SQL.Database();
  db.run(`
    CREATE TABLE IF NOT EXISTS skill_projects (
      id TEXT PRIMARY KEY,
      skillId TEXT NOT NULL,
      tabLabel TEXT NOT NULL DEFAULT '未命名',
      modeId TEXT NOT NULL DEFAULT 'build',
      formData TEXT NOT NULL DEFAULT '{}',
      aiAnalysis TEXT DEFAULT NULL,
      lastUsedAt TEXT DEFAULT NULL,
      completedAt TEXT DEFAULT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);
  persist();
}

export function close(): void {
  if (!db) return;
  db.close();
  db = null;
  dbPath = undefined;
}

// ── Guards ────────────────────────────────────────────────────────────────────

function requireDb(): Database {
  if (!db) throw new Error("skillProjectRepository not opened. Call open() first.");
  return db;
}

function query<T extends object>(sql: string, params: SqlValue[] = []): T[] {
  const d = requireDb();
  const stmt = d.prepare(sql);
  const rows: T[] = [];
  try {
    stmt.bind(params);
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
  } finally {
    stmt.free();
  }
  return rows;
}

function rowToRecord(row: SkillProjectRow): SkillProjectRecord {
  return {
    id: row.id,
    skillId: row.skillId,
    tabLabel: row.tabLabel,
    modeId: row.modeId,
    formData: row.formData,
    aiAnalysis: row.aiAnalysis ?? null,
    lastUsedAt: row.lastUsedAt ?? null,
    completedAt: row.completedAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ── CRUD API ─────────────────────────────────────────────────────────────────

export function listProjects(skillId?: string): SkillProjectRecord[] {
  const d = requireDb();
  if (skillId) {
    return query<SkillProjectRow>(
      "SELECT * FROM skill_projects WHERE skillId = ? ORDER BY createdAt ASC",
      [skillId],
    ).map(rowToRecord);
  }
  return query<SkillProjectRow>(
    "SELECT * FROM skill_projects ORDER BY createdAt ASC",
  ).map(rowToRecord);
}

export function getProject(id: string): SkillProjectRecord | null {
  const rows = query<SkillProjectRow>(
    "SELECT * FROM skill_projects WHERE id = ?",
    [id],
  );
  return rows.length > 0 ? rowToRecord(rows[0]) : null;
}

export function createProject(
  id: string,
  skillId: string,
  tabLabel: string,
  modeId: string,
  formData: string = "{}",
): SkillProjectRecord {
  const d = requireDb();
  const now = new Date().toISOString();
  d.run(
    `INSERT INTO skill_projects (id, skillId, tabLabel, modeId, formData, aiAnalysis, lastUsedAt, completedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?)`,
    [id, skillId, tabLabel, modeId, formData, now, now],
  );
  persist();
  return getProject(id)!;
}

export function updateProject(
  id: string,
  fields: Partial<Pick<SkillProjectRecord, "tabLabel" | "modeId" | "formData">>,
): SkillProjectRecord | null {
  const d = requireDb();
  const existing = getProject(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const tabLabel = fields.tabLabel ?? existing.tabLabel;
  const modeId = fields.modeId ?? existing.modeId;
  const formData = fields.formData ?? existing.formData;

  d.run(
    `UPDATE skill_projects SET tabLabel = ?, modeId = ?, formData = ?, updatedAt = ? WHERE id = ?`,
    [tabLabel, modeId, formData, now, id],
  );
  persist();
  return getProject(id);
}

export function updateProjectFormData(
  id: string,
  formData: string,
): SkillProjectRecord | null {
  return updateProject(id, { formData });
}

export function renameProject(id: string, tabLabel: string): SkillProjectRecord | null {
  return updateProject(id, { tabLabel });
}

export function deleteProject(id: string): boolean {
  const d = requireDb();
  const existing = getProject(id);
  if (!existing) return false;
  d.run("DELETE FROM skill_projects WHERE id = ?", [id]);
  persist();
  return true;
}

export function clearAll(): void {
  const d = requireDb();
  d.run("DELETE FROM skill_projects");
  persist();
}

// ── Phase Skill-1.5: New methods ─────────────────────────────────────────────

export function saveAiAnalysis(id: string, analysis: string): SkillProjectRecord | null {
  const d = requireDb();
  const existing = getProject(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  d.run(
    `UPDATE skill_projects SET aiAnalysis = ?, updatedAt = ? WHERE id = ?`,
    [analysis, now, id],
  );
  persist();
  return getProject(id);
}

export function updateLastUsed(id: string): SkillProjectRecord | null {
  const d = requireDb();
  const existing = getProject(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  d.run(
    `UPDATE skill_projects SET lastUsedAt = ?, updatedAt = ? WHERE id = ?`,
    [now, now, id],
  );
  persist();
  return getProject(id);
}

export function markCompleted(id: string): SkillProjectRecord | null {
  const d = requireDb();
  const existing = getProject(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  d.run(
    `UPDATE skill_projects SET completedAt = ?, updatedAt = ? WHERE id = ?`,
    [now, now, id],
  );
  persist();
  return getProject(id);
}
