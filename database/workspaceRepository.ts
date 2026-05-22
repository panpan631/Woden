import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";
import type { Workspace, WorkspaceInput } from "../shared/types";
import { normalizeTools, validateWorkspaceInput } from "../shared/validation";
import { runMigrations } from "./migrationRunner";

interface WorkspaceRow {
  id: number;
  name: string;
  pinned: number | null;
  description: string | null;
  projectFolder: string | null;
  openProjectFolderOnLaunch: number | null;
  commands: string | null;
  urls: string | null;
  files: string | null;
  aiContext: string | null;
  tools: string | null;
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

function parseJsonArray(value: string | null): string[] {
  if (!value) return [];
  const parsed = JSON.parse(value) as unknown;
  return Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === "string")
    : [];
}

/**
 * Parse and migrate tools from the raw JSON column.
 * Handles both legacy {name,command} and the new {id,name,type,target,...} shapes
 * by delegating to the shared normalizeTools function.
 */
function parseTools(value: string | null) {
  if (!value) return [];
  try {
    return normalizeTools(JSON.parse(value) as unknown);
  } catch {
    return [];
  }
}

function rowToWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: Number(row.id),
    name: row.name,
    pinned: row.pinned === 1,
    description: row.description ?? "",
    projectFolder: row.projectFolder ?? "",
    openProjectFolderOnLaunch: row.openProjectFolderOnLaunch === 1,
    commands: parseJsonArray(row.commands),
    urls: parseJsonArray(row.urls),
    files: parseJsonArray(row.files),
    aiContext: row.aiContext ?? "",
    tools: parseTools(row.tools),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export class WorkspaceRepository {
  private constructor(
    private readonly db: Database,
    private readonly dbPath?: string
  ) {}

  static async open(options: RepositoryOptions = {}): Promise<WorkspaceRepository> {
    const SQL = await getSqlRuntime(options.wasmPath);
    const db =
      options.dbPath && existsSync(options.dbPath)
        ? new SQL.Database(await readFile(options.dbPath))
        : new SQL.Database();

    const repository = new WorkspaceRepository(db, options.dbPath);
    repository.initialize();
    runMigrations(db);
    await repository.persist();
    return repository;
  }

  async list(): Promise<Workspace[]> {
    return this.query<WorkspaceRow>(
      "SELECT * FROM workspaces ORDER BY updatedAt DESC, id DESC"
    ).map(rowToWorkspace);
  }

  async get(id: number): Promise<Workspace | null> {
    const row = this.query<WorkspaceRow>(
      "SELECT * FROM workspaces WHERE id = ?", [id]
    )[0];
    return row ? rowToWorkspace(row) : null;
  }

  async create(input: Partial<WorkspaceInput>): Promise<Workspace> {
    const data = validateWorkspaceInput(input);
    const now = new Date().toISOString();

    this.db.run(
      `INSERT INTO workspaces
        (name, pinned, description, projectFolder, openProjectFolderOnLaunch,
         commands, urls, files, aiContext, tools, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.name,
        data.pinned ? 1 : 0,
        data.description,
        data.projectFolder,
        data.openProjectFolderOnLaunch ? 1 : 0,
        JSON.stringify(data.commands),
        JSON.stringify(data.urls),
        JSON.stringify(data.files),
        data.aiContext,
        JSON.stringify(data.tools),
        now,
        now
      ]
    );

    const id = Number(
      this.query<{ id: number }>("SELECT last_insert_rowid() AS id")[0].id
    );
    await this.persist();
    const created = await this.get(id);
    if (!created) throw new Error("Workspace was not created");
    return created;
  }

  async update(id: number, input: Partial<WorkspaceInput>): Promise<Workspace> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`Workspace ${id} not found`);

    const data = validateWorkspaceInput(input);
    const now = new Date().toISOString();

    this.db.run(
      `UPDATE workspaces
       SET name = ?, pinned = ?, description = ?, projectFolder = ?, openProjectFolderOnLaunch = ?,
           commands = ?, urls = ?, files = ?, aiContext = ?, tools = ?, updatedAt = ?
       WHERE id = ?`,
      [
        data.name,
        data.pinned ? 1 : 0,
        data.description,
        data.projectFolder,
        data.openProjectFolderOnLaunch ? 1 : 0,
        JSON.stringify(data.commands),
        JSON.stringify(data.urls),
        JSON.stringify(data.files),
        data.aiContext,
        JSON.stringify(data.tools),
        now,
        id
      ]
    );

    await this.persist();
    const updated = await this.get(id);
    if (!updated) throw new Error(`Workspace ${id} not found`);
    return updated;
  }

  async delete(id: number): Promise<void> {
    this.db.run("DELETE FROM workspaces WHERE id = ?", [id]);
    await this.persist();
  }

  /**
   * Upsert a workspace from a backup with a specific ID and timestamps.
   * Used by Phase 2-D-6 backup restore to preserve original IDs.
   */
  async upsertFromBackup(ws: Workspace): Promise<void> {
    this.db.run(
      `INSERT OR REPLACE INTO workspaces
        (id, name, pinned, description, projectFolder, openProjectFolderOnLaunch,
         commands, urls, files, aiContext, tools, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ws.id,
        ws.name,
        ws.pinned ? 1 : 0,
        ws.description,
        ws.projectFolder,
        ws.openProjectFolderOnLaunch ? 1 : 0,
        JSON.stringify(ws.commands),
        JSON.stringify(ws.urls),
        JSON.stringify(ws.files),
        ws.aiContext,
        JSON.stringify(ws.tools),
        ws.createdAt,
        ws.updatedAt,
      ]
    );
    await this.persist();
  }

  async close(): Promise<void> {
    await this.persist();
    this.db.close();
  }

  private initialize(): void {
    // Core workspace table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS workspaces (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        description TEXT NOT NULL DEFAULT '',
        projectFolder TEXT NOT NULL DEFAULT '',
        commands TEXT NOT NULL DEFAULT '[]',
        urls TEXT NOT NULL DEFAULT '[]',
        files TEXT NOT NULL DEFAULT '[]',
        aiContext TEXT NOT NULL DEFAULT '',
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      )
    `);

    // Migrations — safe: ignore if column already exists
    try {
      this.db.run(
        "ALTER TABLE workspaces ADD COLUMN openProjectFolderOnLaunch INTEGER NOT NULL DEFAULT 0"
      );
    } catch { /* already exists */ }

    try {
      this.db.run(
        "ALTER TABLE workspaces ADD COLUMN tools TEXT NOT NULL DEFAULT '[]'"
      );
    } catch { /* already exists */ }

    try {
      this.db.run(
        "ALTER TABLE workspaces ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0"
      );
    } catch { /* already exists */ }

    // Keep legacy tables so existing DB files don't error on open
    this.db.run(`
      CREATE TABLE IF NOT EXISTS knowledge_categories (
        id TEXT PRIMARY KEY, name TEXT NOT NULL,
        createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS knowledge_notes (
        id TEXT PRIMARY KEY, categoryId TEXT NOT NULL,
        title TEXT NOT NULL, content TEXT NOT NULL,
        tags TEXT NOT NULL DEFAULT '[]',
        favorite INTEGER NOT NULL DEFAULT 0,
        locked INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS command_items (
        id TEXT PRIMARY KEY, title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT '通用',
        actionType TEXT NOT NULL, actionPayload TEXT NOT NULL DEFAULT '',
        enabled INTEGER NOT NULL DEFAULT 1,
        sortOrder INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS download_tasks (
        id TEXT PRIMARY KEY, url TEXT NOT NULL,
        source TEXT NOT NULL, saveDir TEXT NOT NULL,
        fileName TEXT NOT NULL, filePath TEXT,
        status TEXT NOT NULL, progress INTEGER NOT NULL DEFAULT 0,
        speed TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '',
        extractionCode TEXT,
        createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS app_key_values (
        key TEXT PRIMARY KEY, value TEXT NOT NULL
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
