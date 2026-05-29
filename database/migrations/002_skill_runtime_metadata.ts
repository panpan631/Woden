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
 */
import type { Database } from "sql.js";

export const id = 2;
export const name = "add_skill_runtime_metadata";

export function up(db: Database): void {
  // Add columns only if they don't exist (safe migration pattern)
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

  if (!existingCols.has("runtimePattern")) {
    db.run("ALTER TABLE skills ADD COLUMN runtimePattern TEXT");
  }
  if (!existingCols.has("runtimeExecutor")) {
    db.run("ALTER TABLE skills ADD COLUMN runtimeExecutor TEXT");
  }
  if (!existingCols.has("requiredTools")) {
    db.run("ALTER TABLE skills ADD COLUMN requiredTools TEXT");
  }
  if (!existingCols.has("requiredPermissions")) {
    db.run("ALTER TABLE skills ADD COLUMN requiredPermissions TEXT");
  }
}