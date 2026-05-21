/**
 * Skill repository — persists skill metadata using SQLite.
 * Follows the same repository pattern as vaultRepository and workspaceRepository.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";
import type { SkillDefinition } from "../shared/skills/types";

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

  async getEntryPath(id: string): Promise<string | null> {
    const skill = await this.get(id);
    if (!skill?.entryFile) return null;

    // Built-in skills are served from renderer/assets/
    if (skill.kind === "built-in") {
      return path.join(process.cwd(), "renderer", "assets", skill.entryFile);
    }

    // Future: imported skills store the path in the entryFile field directly
    return skill.entryFile;
  }

  async rename(id: string, name: string): Promise<SkillDefinition | null> {
    this.db.run("UPDATE skills SET name = ? WHERE id = ?", [name, id]);
    await this.persist();
    return this.get(id);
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