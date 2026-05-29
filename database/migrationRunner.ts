/**
 * Lightweight migration runner for SQLite databases.
 *
 * Responsibilities:
 *  - Create `schema_version` table when absent
 *  - Seed version=1 for pre-existing databases (baseline assumption)
 *  - Apply only pending migrations in ascending order
 *  - After version-based migrations, run `repairIfMissing` hooks on all
 *    registered migrations — this self-heals databases where a migration
 *    was marked applied but its schema changes never took effect.
 *  - Log only when migrations are applied or fail (silent when up-to-date)
 */

import type { Database } from "sql.js";
import { migrations } from "./migrations/index";

// ── Version table helpers ──────────────────────────────────────────────────

const VERSION_TABLE = "schema_version";
const VERSION_DDL = `
  CREATE TABLE IF NOT EXISTS ${VERSION_TABLE} (
    version INTEGER NOT NULL DEFAULT 0
  )
`;

function getVersion(db: Database): number {
  const tableExists = db.prepare(
    `SELECT name FROM sqlite_master WHERE type='table' AND name=?`,
  );
  try {
    tableExists.bind([VERSION_TABLE]);
    if (!tableExists.step()) return -1; // table does not exist
  } finally {
    tableExists.free();
  }

  const stmt = db.prepare(`SELECT MAX(version) AS v FROM ${VERSION_TABLE}`);
  try {
    if (stmt.step()) {
      const row = stmt.getAsObject() as { v: number | null };
      return typeof row.v === "number" ? row.v : 0;
    }
    return 0;
  } finally {
    stmt.free();
  }
}

function setVersion(db: Database, version: number): void {
  db.run(`DELETE FROM ${VERSION_TABLE}`);
  db.run(`INSERT INTO ${VERSION_TABLE} (version) VALUES (?)`, [version]);
}

// ── Post-migration self-healing ────────────────────────────────────────────

/**
 * Run `repairIfMissing` hooks on all registered migrations that export one.
 *
 * This ensures that even when `schema_version` reports a migration as applied,
 * the actual schema changes are verified and applied if missing. This handles
 * the case where a migration was marked applied but the ALTER TABLE (or other
 * DDL) was never actually executed.
 *
 * Each repair hook is idempotent: it checks PRAGMA or equivalent before making
 * changes. This function is safe to call on every startup.
 */
function runRepairIfMissing(db: Database): void {
  for (const migration of migrations) {
    if (typeof migration.repairIfMissing === "function") {
      try {
        migration.repairIfMissing(db);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(
          `[migrations] repairIfMissing hook for ${migration.id}: ${migration.name} failed — ${message}`,
        );
        // Non-fatal: don't block startup for a repair failure
      }
    }
  }
}

// ── Public API ─────────────────────────────────────────────────────────────

export interface MigrationResult {
  currentVersion: number;
  targetVersion: number;
  applied: number[];
  skipped: number;
  repairedColumns: boolean;
}

/**
 * Run pending migrations on a database instance.
 *
 * Rules:
 *  - If `schema_version` table does not exist, create it and seed version=1
 *    (treating the existing schema as the stable baseline).
 *  - Apply only migrations whose id > current version.
 *  - Update version after each successful migration.
 *  - On failure, log details and re-throw.
 *  - After all version-based migrations, run `repairIfMissing` hooks
 *    regardless of the current schema_version.
 *
 * This function does NOT persist the database to disk — callers
 * remain responsible for persisting after migrations succeed.
 */
export function runMigrations(db: Database): MigrationResult {
  // 1. Ensure version table
  db.run(VERSION_DDL);

  let current = getVersion(db);

  // 2. Seed baseline for existing databases
  if (current === -1 || current === 0) {
    setVersion(db, 1);
    current = 1;
  }

  // 3. Collect pending migrations
  const latestMigration = migrations.length > 0
    ? migrations[migrations.length - 1].id
    : 0;

  const alreadyUpToDate = current >= latestMigration;

  if (!alreadyUpToDate) {
    const pending = migrations.filter((m) => m.id > current);
    console.log(
      `[migrations] Current version ${current} → target ${latestMigration} (${pending.length} pending)`,
    );

    // 4. Apply pending migrations sequentially
    for (const migration of pending) {
      console.log(`[migrations] Running ${migration.id}: ${migration.name}…`);
      try {
        migration.up(db);
        setVersion(db, migration.id);
        console.log(`[migrations] ${migration.id}: ${migration.name} ✓ done`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(
          `[migrations] ${migration.id}: ${migration.name} ✗ FAILED — ${message}`,
        );
        throw new Error(
          `Migration ${migration.id} (${migration.name}) failed: ${message}`,
        );
      }
    }
  }

  // 5. Post-migration self-healing — always run regardless of version
  runRepairIfMissing(db);

  return {
    currentVersion: current,
    targetVersion: latestMigration,
    applied: alreadyUpToDate ? [] : migrations.filter((m) => m.id > current).map((m) => m.id),
    skipped: 0,
    repairedColumns: false, // Caller can re-check if needed; maintained for interface stability
  };
}