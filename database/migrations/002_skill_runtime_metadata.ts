/**
 * Migration 002 – Add runtime metadata columns to skills table
 *
 * Adds nullable columns for runtime tool/pattern metadata that was being
 * dropped during persistence:
 *   - runtimePattern      TEXT  (e.g. "launcher", "interactive", etc.)
 *   - runtimeExecutor     TEXT  (e.g. "environment_check")
 *   - requiredTools       TEXT  (JSON array of tool names)
 *   - requiredPermissions TEXT  (JSON array of permission names)
 *
 * All columns are nullable for backward compatibility with existing data.
 *
 * This migration also exports a `repairIfMissing` function that can be called
 * on every startup regardless of schema_version, to self-heal databases where
 * migration_002 was marked applied but columns were never actually created.
 */
import type { Database } from "sql.js";

export const id = 2;
export const name = "add_skill_runtime_metadata";

/** The columns this migration is responsible for */
const REQUIRED_COLUMNS = [
  "runtimePattern",
  "runtimeExecutor",
  "requiredTools",
  "requiredPermissions",
] as const;

/**
 * Check which of the required columns are missing from the skills table.
 */
function getMissingColumns(db: Database): string[] {
  const existingCols = new Set<string>();
  const stmt = db.prepare("PRAGMA table_info(skills)");
  try {
    while (stmt.step()) {
      const row = stmt.getAsObject() as { name: string };
      existingCols.add(row.name);
    }
  } finally {
    stmt.free();
  }

  return REQUIRED_COLUMNS.filter((col) => !existingCols.has(col));
}

/**
 * Add any missing runtime columns to the skills table.
 * Each column is added individually only if absent.
 * Safe to call multiple times — never drops or recreates the table.
 */
function addMissingColumns(db: Database, missing: string[]): void {
  for (const col of missing) {
    db.run(`ALTER TABLE skills ADD COLUMN ${col} TEXT`);
  }
}

/**
 * Standard migration function — runs during normal version-based migration.
 * Adds columns only if they don't exist.
 *
 * If the skills table doesn't exist (migration 001 hasn't run yet), this is
 * a no-op.
 */
export function up(db: Database): void {
  // Check if skills table exists — if not, nothing to do
  const tableCheck = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='skills'",
  );
  let tableExists = false;
  try {
    if (tableCheck.step()) {
      tableExists = true;
    }
  } finally {
    tableCheck.free();
  }

  if (!tableExists) {
    return;
  }

  const missing = getMissingColumns(db);
  if (missing.length > 0) {
    addMissingColumns(db, missing);
    console.log(
      `[migration 002] Added missing columns: ${missing.join(", ")}`,
    );
  }
}

/**
 * Self-healing repair function — safe to call on every startup.
 *
 * Checks PRAGMA table_info(skills) and ALTER TABLE ADD COLUMN only for
 * columns that are missing. Never drops or recreates the table.
 * Never modifies existing rows. Idempotent.
 *
 * If the skills table doesn't exist yet (e.g., first run before baseline
 * migration), this is a no-op — there is nothing to repair.
 */
export function repairIfMissing(db: Database): void {
  // Check if skills table exists at all — if not, nothing to repair
  const tableCheck = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='skills'",
  );
  let tableExists = false;
  try {
    if (tableCheck.step()) {
      tableExists = true;
    }
  } finally {
    tableCheck.free();
  }

  if (!tableExists) {
    return; // No skills table yet — nothing to repair
  }

  const missing = getMissingColumns(db);
  if (missing.length > 0) {
    addMissingColumns(db, missing);
    console.log(
      `[migration 002 repair] Added missing columns: ${missing.join(", ")}`,
    );
  }
}