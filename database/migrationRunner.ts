/**
 * Lightweight migration runner for SQLite databases.
 *
 * Responsibilities:
 *  - Create `schema_version` table when absent
 *  - Seed version=1 for pre-existing databases (baseline assumption)
 *  - Apply only pending migrations in ascending order
 *  - Log progress and failures to console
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

// ── Public API ─────────────────────────────────────────────────────────────

export interface MigrationResult {
  currentVersion: number;
  targetVersion: number;
  applied: number[];
  skipped: number;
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
    console.log(
      "[migrations] No version record – treating as baseline (version 1)",
    );
    setVersion(db, 1);
    current = 1;
  }

  // 3. Collect pending migrations
  const latestMigration = migrations.length > 0
    ? migrations[migrations.length - 1].id
    : 0;

  if (current >= latestMigration) {
    console.log(
      `[migrations] Already at version ${current} (latest ${latestMigration}) – nothing to apply`,
    );
    return { currentVersion: current, targetVersion: current, applied: [], skipped: 0 };
  }

  const pending = migrations.filter((m) => m.id > current);
  console.log(
    `[migrations] Current version ${current} → target ${latestMigration} (${pending.length} pending)`,
  );

  // 4. Apply pending migrations sequentially
  const applied: number[] = [];
  for (const migration of pending) {
    console.log(`[migrations] Running ${migration.id}: ${migration.name}…`);
    try {
      migration.up(db);
      setVersion(db, migration.id);
      applied.push(migration.id);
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

  return {
    currentVersion: current,
    targetVersion: latestMigration,
    applied,
    skipped: 0,
  };
}