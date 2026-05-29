/**
 * Skill repository — persists skill metadata using SQLite.
 * Follows the same repository pattern as vaultRepository and workspaceRepository.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";
import type { SkillDefinition } from "../shared/skills/types";
import { runMigrations } from "./migrationRunner";

// This repository only persists custom/imported user skills and user state
// (e.g. hidden_official_skills, deleted_skill_ids). Do not duplicate built-in
// definitions here.

interface SkillRow {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  kind: string;
  icon: string;
  entryFile: string | null;
  installedAt: string;
  enabled: number;
  runtimePattern?: string | null;
  runtimeExecutor?: string | null;
  requiredTools?: string | null;
  requiredPermissions?: string | null;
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
      locateFile: (file) => wasmPath ?? defaultWasmPath(file),
    });
  }
  return sqlRuntime as Promise<SqlJsStatic>;
}

/** @internal Exported for unit testing */
export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** @internal Exported for unit testing */
export function rowToSkillDefinition(row: SkillRow): SkillDefinition {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    version: row.version,
    kind: row.kind as SkillDefinition["kind"],
    icon: row.icon,
    entryFile: row.entryFile ?? undefined,
    runtimePattern: row.runtimePattern ?? undefined,
    runtimeExecutor: (row.runtimeExecutor ?? undefined) as SkillDefinition["runtimeExecutor"] | undefined,
    requiredTools: parseJsonArray(row.requiredTools),
    requiredPermissions: parseJsonArray(row.requiredPermissions),
  };
}

export class SkillRepository {
  private constructor(
    private readonly db: Database,
    private readonly dbPath?: string,
  ) {}

  static async open(options: RepositoryOptions = {}): Promise<SkillRepository> {
    const SQL = await getSqlRuntime(options.wasmPath);
    const db =
      options.dbPath && existsSync(options.dbPath)
        ? new SQL.Database(await readFile(options.dbPath))
        : new SQL.Database();

    const repository = new SkillRepository(db, options.dbPath);
    repository.initialize();
    runMigrations(db);
    await repository.persist();
    return repository;
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Save (insert or update) a skill definition to the database.
   * Used by the import flow to persist imported skills.
   */
  async save(skill: SkillDefinition): Promise<SkillDefinition> {
    // Remove tombstones so a previously deleted skill is restored on re-import.
    this.db.run("DELETE FROM deleted_skill_ids WHERE skill_id = ?", [skill.id]);
    this.db.run("DELETE FROM hidden_official_skills WHERE skill_id = ?", [skill.id]);

    const now = new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO skills (id, name, description, category, version, kind, icon, entryFile, installedAt, enabled, runtimePattern, runtimeExecutor, requiredTools, requiredPermissions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [
        skill.id,
        skill.name,
        skill.description ?? "",
        skill.category ?? "",
        skill.version ?? "1.0.0",
        skill.kind ?? "imported",
        skill.icon ?? "",
        skill.entryFile ?? null,
        now,
        skill.runtimePattern ?? null,
        skill.runtimeExecutor ?? null,
        JSON.stringify(skill.requiredTools ?? []),
        JSON.stringify(skill.requiredPermissions ?? []),
      ],
    );
    await this.persist();
    return skill;
  }

  async list(): Promise<SkillDefinition[]> {
    // Exclude any skill whose id appears in deleted_skill_ids (unified tombstone
    // for both custom and built-in skills).
    const rows = this.query<SkillRow>(
      "SELECT * FROM skills WHERE enabled = 1 AND id NOT IN (SELECT skill_id FROM deleted_skill_ids) ORDER BY name ASC",
    );
    return rows.map(rowToSkillDefinition);
  }

  async get(id: string): Promise<SkillDefinition | null> {
    const rows = this.query<SkillRow>(
      "SELECT * FROM skills WHERE id = ? AND enabled = 1 AND id NOT IN (SELECT skill_id FROM deleted_skill_ids)",
      [id],
    );
    return rows.length > 0 ? rowToSkillDefinition(rows[0]) : null;
  }

  async rename(id: string, name: string): Promise<SkillDefinition | null> {
    const existing = await this.get(id);
    if (!existing) return null;
    if (existing.kind === "built-in") return null;

    this.db.run("UPDATE skills SET name = ? WHERE id = ?", [name, id]);
    await this.persist();
    return this.get(id);
  }

  /**
   * Delete a skill by id.
   *
   * - Imported/custom skills (kind !== "built-in"): physically removed from the
   *   `skills` table entirely; any existing tombstones are also cleared so that
   *   re-importing the same skill id later behaves like a fresh import.
   * - Built-in/static skills (kind === "built-in") or skills not found in DB:
   *   cannot be removed from the registry at runtime, so their ID is recorded in
   *   both deleted_skill_ids and the legacy hidden_official_skills tombstone
   *   table for backward compatibility. The registry loader filters these out
   *   when building the visible list.
   *
   * Returns true if the skill was successfully deleted or hidden.
   */
  async delete(id: string): Promise<boolean> {
    const existingRows = this.query<SkillRow>(
      "SELECT * FROM skills WHERE id = ? AND enabled = 1",
      [id],
    );
    const row = existingRows.length > 0 ? existingRows[0] : null;

    if (row && row.kind !== "built-in") {
      // Imported/custom skill: physically delete from DB, clear any tombstones.
      // Re-importing the same id later will behave like a fresh import.
      this.db.run("DELETE FROM skills WHERE id = ?", [id]);
      this.db.run("DELETE FROM deleted_skill_ids WHERE skill_id = ?", [id]);
      this.db.run("DELETE FROM hidden_official_skills WHERE skill_id = ?", [id]);
      await this.persist();
      return true;
    }

    // Built-in skill or skill not found in custom DB: record tombstone only.
    this.db.run(
      "INSERT OR IGNORE INTO deleted_skill_ids (skill_id, deleted_at) VALUES (?, ?)",
      [id, new Date().toISOString()],
    );
    this.db.run(
      "INSERT OR IGNORE INTO hidden_official_skills (skill_id, hidden_at) VALUES (?, ?)",
      [id, new Date().toISOString()],
    );
    await this.persist();
    return true;
  }

  /**
   * Check whether a skill id has been deleted (tombstoned).
   */
  async isDeleted(id: string): Promise<boolean> {
    const rows = this.query<{ skill_id: string }>(
      "SELECT skill_id FROM deleted_skill_ids WHERE skill_id = ?",
      [id],
    );
    return rows.length > 0;
  }

  /**
   * List all deleted skill ids (for IPC exposure or debugging).
   */
  async listDeletedSkillIds(): Promise<string[]> {
    const rows = this.query<{ skill_id: string }>(
      "SELECT skill_id FROM deleted_skill_ids ORDER BY deleted_at ASC",
    );
    return rows.map((r) => r.skill_id);
  }

  /**
   * Restore a previously deleted skill by removing its tombstone.
   * Does NOT re-insert into the skills table (the caller must do that
   * separately for custom skills if needed).
   */
  async restore(id: string): Promise<boolean> {
    const rows = this.query<{ skill_id: string }>(
      "SELECT skill_id FROM deleted_skill_ids WHERE skill_id = ?",
      [id],
    );
    if (rows.length === 0) return false;

    this.db.run("DELETE FROM deleted_skill_ids WHERE skill_id = ?", [id]);
    this.db.run("DELETE FROM hidden_official_skills WHERE skill_id = ?", [id]);
    await this.persist();
    return true;
  }

  /**
   * Reset the category of all skills matching oldCategory to "" (未分类).
   * Used when a category is deleted to avoid dangling references.
   */
  async resetCategoryByName(oldCategory: string): Promise<void> {
    this.db.run(
      "UPDATE skills SET category = '' WHERE category = ?",
      [oldCategory],
    );
    await this.persist();
  }

  /**
   * Set the category of a skill. Built-in skills are rejected.
   * An empty string maps to "未分类".
   */
  async setCategory(id: string, category: string): Promise<SkillDefinition | null> {
    const existing = await this.get(id);
    if (!existing) return null;
    if (existing.kind === "built-in") return null;

    const resolvedCategory = category.trim() || "未分类";
    this.db.run("UPDATE skills SET category = ? WHERE id = ?", [resolvedCategory, id]);
    await this.persist();
    return this.get(id);
  }

  // ── Hidden official skills (legacy) ────────────────────────────────────────

  /**
   * Hide a built-in/official skill from the visible list.
   * Legacy — prefer the unified deleted_skill_ids approach.
   */
  async hideOfficialSkill(id: string): Promise<boolean> {
    // Also record in the unified tombstone table
    this.db.run(
      "INSERT OR IGNORE INTO deleted_skill_ids (skill_id, deleted_at) VALUES (?, ?)",
      [id, new Date().toISOString()],
    );
    this.db.run(
      "INSERT OR IGNORE INTO hidden_official_skills (skill_id, hidden_at) VALUES (?, ?)",
      [id, new Date().toISOString()],
    );
    await this.persist();
    return true;
  }

  /** Unhide a previously hidden official skill. Used for future restore UI. */
  async unhideOfficialSkill(id: string): Promise<boolean> {
    const rows = this.query<{ skill_id: string }>(
      "SELECT skill_id FROM hidden_official_skills WHERE skill_id = ?",
      [id],
    );
    if (rows.length === 0) return false;

    this.db.run("DELETE FROM hidden_official_skills WHERE skill_id = ?", [id]);
    // Also remove from unified tombstone
    this.db.run("DELETE FROM deleted_skill_ids WHERE skill_id = ?", [id]);
    await this.persist();
    return true;
  }

  /** List IDs of all hidden official skills (legacy). */
  async listHiddenOfficialSkillIds(): Promise<string[]> {
    const rows = this.query<{ skill_id: string }>(
      "SELECT skill_id FROM hidden_official_skills ORDER BY hidden_at ASC",
    );
    return rows.map((r) => r.skill_id);
  }

  async close(): Promise<void> {
    await this.persist();
    this.db.close();
  }

  // ── Internal ────────────────────────────────────────────────────────────────

  private initialize(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS skills (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT '',
        version TEXT NOT NULL DEFAULT '1.0.0',
        kind TEXT NOT NULL DEFAULT 'built-in',
        icon TEXT NOT NULL DEFAULT '',
        entryFile TEXT,
        installedAt TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1
      )
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS hidden_official_skills (
        skill_id TEXT PRIMARY KEY,
        hidden_at TEXT NOT NULL
      )
    `);

    // Unified tombstone table — records all deleted skill ids regardless of kind.
    // Used by list() and get() to transparently filter deleted skills.
    this.db.run(`
      CREATE TABLE IF NOT EXISTS deleted_skill_ids (
        skill_id TEXT PRIMARY KEY,
        deleted_at TEXT NOT NULL
      )
    `);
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