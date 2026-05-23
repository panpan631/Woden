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

// ── Built-in skills ──────────────────────────────────────────────────────────

const BUILT_IN_SKILLS: SkillDefinition[] = [
  {
    id: "pm_thinking",
    name: "产品思考框架",
    description: "产品经理全流程思考工具，覆盖构建与分析两种模式",
    category: "产品",
    version: "1.0.0",
    kind: "built-in",
    icon: "🧠",
  },
  {
    id: "prd_generator",
    name: "PRD 生成器",
    description: "将产品想法转化为结构化 PRD 文档，包含用户故事、成功指标和风险分析",
    category: "产品",
    version: "1.0.0",
    kind: "built-in",
    icon: "📋",
  },
  {
    id: "longform_writer",
    name: "长文撰写",
    description: "根据主题、受众和风格要求，生成结构化长文，含标题、摘要和要点",
    category: "写作",
    version: "1.0.0",
    kind: "built-in",
    icon: "✍️",
  },
  {
    id: "research_synthesizer",
    name: "研究整合器",
    description: "整合原始笔记、URL和多源资料，提炼摘要、洞察和行动项",
    category: "研究",
    version: "1.0.0",
    kind: "built-in",
    icon: "🔬",
  },
  {
    id: "code_review_assistant",
    name: "代码审查助手",
    description: "审查源码，识别问题、安全隐患和重构机会，给出具体改进建议",
    category: "编程",
    version: "1.0.0",
    kind: "built-in",
    icon: "🔍",
  },
  {
    id: "marketing_campaign_planner",
    name: "营销策划师",
    description: "为产品或服务制定完整的营销战役策略，含文案、渠道和KPI建议",
    category: "营销",
    version: "1.0.0",
    kind: "built-in",
    icon: "📢",
  },
];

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

function rowToSkillDefinition(row: SkillRow): SkillDefinition {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    version: row.version,
    kind: row.kind as SkillDefinition["kind"],
    icon: row.icon,
    entryFile: row.entryFile ?? undefined,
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
    await repository.seedBuiltInSkills();
    await repository.persist();
    return repository;
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  async list(): Promise<SkillDefinition[]> {
    const rows = this.query<SkillRow>(
      "SELECT * FROM skills WHERE enabled = 1 ORDER BY name ASC",
    );
    return rows.map(rowToSkillDefinition);
  }

  async get(id: string): Promise<SkillDefinition | null> {
    const rows = this.query<SkillRow>(
      "SELECT * FROM skills WHERE id = ? AND enabled = 1",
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
   * Delete a skill by id. Built-in skills are protected and cannot be deleted.
   * Returns true if deleted, false if it was a built-in skill.
   */
  async delete(id: string): Promise<boolean> {
    const existing = await this.get(id);
    if (!existing) return false;
    if (existing.kind === "built-in") return false;

    this.db.run("DELETE FROM skills WHERE id = ?", [id]);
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

  // ── Hidden official skills ─────────────────────────────────────────────────

  /**
   * Hide a built-in/official skill from the visible list.
   * Returns false if the skill is not built-in or doesn't exist.
   */
  async hideOfficialSkill(id: string): Promise<boolean> {
    const existing = await this.get(id);
    if (!existing) return false;
    if (existing.kind !== "built-in") return false;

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
    await this.persist();
    return true;
  }

  /** List IDs of all hidden official skills. */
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
  }

  private async seedBuiltInSkills(): Promise<void> {
    const now = new Date().toISOString();

    for (const skill of BUILT_IN_SKILLS) {
      const existing = this.query<{ id: string }>(
        "SELECT id FROM skills WHERE id = ?",
        [skill.id],
      );
      if (existing.length > 0) continue;

      this.db.run(
        `INSERT INTO skills
          (id, name, description, category, version, kind, icon, entryFile, installedAt, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          skill.id,
          skill.name,
          skill.description,
          skill.category,
          skill.version,
          skill.kind,
          skill.icon,
          skill.entryFile ?? null,
          now,
        ],
      );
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