/**
 * Skill category repository — persists skill categories using SQLite.
 * Provides CRUD operations with built-in category protection.
 * Table: skill_categories
 * Fields: id, name, isBuiltIn, sortOrder
 */

import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";

// ── Types ────────────────────────────────────────────────────────────────────

export interface SkillCategory {
  id: string;
  name: string;
  isBuiltIn: boolean;
  sortOrder: number;
}

interface SkillCategoryRow {
  id: string;
  name: string;
  isBuiltIn: number;
  sortOrder: number;
}

// ── Built-in categories ──────────────────────────────────────────────────────

const BUILT_IN_CATEGORIES: { id: string; name: string; sortOrder: number }[] = [
  { id: "product", name: "产品", sortOrder: 0 },
  { id: "operations", name: "运营", sortOrder: 1 },
  { id: "sales", name: "销售", sortOrder: 2 },
  { id: "other", name: "其他", sortOrder: 3 },
];

// ── Module-level singletons ──────────────────────────────────────────────────

let db: Database | null = null;
let sqlRuntime: Promise<SqlJsStatic> | null = null;

function getSqlRuntime(): Promise<SqlJsStatic> {
  if (!sqlRuntime) {
    sqlRuntime = initSqlJs();
  }
  return sqlRuntime;
}

// ── Exported async lifecycle ─────────────────────────────────────────────────

export async function open(): Promise<void> {
  if (db) return;
  const SQL = await getSqlRuntime();
  db = new SQL.Database();
  db.run(`
    CREATE TABLE IF NOT EXISTS skill_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      isBuiltIn INTEGER NOT NULL DEFAULT 0,
      sortOrder INTEGER NOT NULL DEFAULT 0
    )
  `);
  seedBuiltInCategories();
}

function seedBuiltInCategories(): void {
  if (!db) return;
  for (const cat of BUILT_IN_CATEGORIES) {
    const existing = query<{ id: string }>(
      "SELECT id FROM skill_categories WHERE id = ?",
      [cat.id],
    );
    if (existing.length > 0) continue;
    db.run(
      "INSERT INTO skill_categories (id, name, isBuiltIn, sortOrder) VALUES (?, ?, 1, ?)",
      [cat.id, cat.name, cat.sortOrder],
    );
  }
}

export function close(): void {
  if (!db) return;
  db.close();
  db = null;
}

// ── Guards ────────────────────────────────────────────────────────────────────

function requireDb(): Database {
  if (!db) throw new Error("skillCategoryRepository not opened. Call open() first.");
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

function rowToCategory(row: SkillCategoryRow): SkillCategory {
  return {
    id: row.id,
    name: row.name,
    isBuiltIn: row.isBuiltIn === 1,
    sortOrder: row.sortOrder,
  };
}

// ── CRUD API ─────────────────────────────────────────────────────────────────

export function listCategories(): SkillCategory[] {
  return query<SkillCategoryRow>(
    "SELECT * FROM skill_categories ORDER BY sortOrder ASC",
  ).map(rowToCategory);
}

export function getCategory(id: string): SkillCategory | null {
  const rows = query<SkillCategoryRow>(
    "SELECT * FROM skill_categories WHERE id = ?",
    [id],
  );
  return rows.length > 0 ? rowToCategory(rows[0]) : null;
}

export function createCategory(name: string): SkillCategory {
  const d = requireDb();
  const id = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // Get max sortOrder for new category
  const maxOrder = query<{ maxOrder: number }>(
    "SELECT MAX(sortOrder) as maxOrder FROM skill_categories",
  );
  const sortOrder = (maxOrder[0]?.maxOrder ?? -1) + 1;
  d.run(
    "INSERT INTO skill_categories (id, name, isBuiltIn, sortOrder) VALUES (?, ?, 0, ?)",
    [id, name, sortOrder],
  );
  return getCategory(id)!;
}

export function renameCategory(id: string, name: string): SkillCategory | null {
  const d = requireDb();
  const existing = getCategory(id);
  if (!existing) return null;
  d.run("UPDATE skill_categories SET name = ? WHERE id = ?", [name, id]);
  return getCategory(id);
}

export function deleteCategory(id: string): boolean {
  const d = requireDb();
  const existing = getCategory(id);
  if (!existing) return false;
  // Built-in categories cannot be deleted
  if (existing.isBuiltIn) return false;
  d.run("DELETE FROM skill_categories WHERE id = ?", [id]);
  return true;
}
