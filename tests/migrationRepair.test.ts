/**
 * Migration repair tests — verify idempotent self-healing for migration_002.
 *
 * These tests use fresh in-memory SQLite databases and simulate:
 *  - DB at version 2 (migration_002 marked applied) but missing columns
 *  - DB at version 2 with columns already present (no-op)
 *  - DB at version 1 that runs normal migration and gets columns
 *  - Existing skill rows survive after repair
 */

import { describe, it, expect, beforeAll } from "vitest";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import { runMigrations } from "../database/migrationRunner";
import { migrations } from "../database/migrations/index";

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

function createDb(): Database {
  return new SQL.Database();
}

/**
 * Helper: create a database with a skills table at version 2 (migration_002
 * marked applied) but WITHOUT the runtime metadata columns.
 *
 * This simulates the damaged state: schema_version = 2 but ALTER TABLE
 * was never executed.
 */
function createDamagedDb(): Database {
  const db = createDb();

  // Create version 1 baseline: a minimal skills table without runtime columns
  db.run(`
    CREATE TABLE skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT,
      version TEXT,
      kind TEXT,
      icon TEXT,
      entryFile TEXT,
      installedAt TEXT,
      enabled INTEGER DEFAULT 1
    )
  `);

  // Set schema_version to 2 — simulating that migration_002 was recorded
  // as applied but its columns were never added
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL DEFAULT 0)");
  db.run("INSERT INTO schema_version (version) VALUES (2)");

  return db;
}

/**
 * Helper: create a pristine database with a complete skills table
 * that already has all four runtime columns — simulating a healthy DB
 * at version 2.
 */
function createHealthyDb(): Database {
  const db = createDb();

  db.run(`
    CREATE TABLE skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT,
      version TEXT,
      kind TEXT,
      icon TEXT,
      entryFile TEXT,
      installedAt TEXT,
      enabled INTEGER DEFAULT 1,
      runtimePattern TEXT,
      runtimeExecutor TEXT,
      requiredTools TEXT,
      requiredPermissions TEXT
    )
  `);

  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL DEFAULT 0)");
  db.run("INSERT INTO schema_version (version) VALUES (2)");

  return db;
}

/**
 * Helper: create a database at version 1 that needs migration_002 applied
 * normally.
 */
function createVersion1Db(): Database {
  const db = createDb();

  db.run(`
    CREATE TABLE skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT,
      version TEXT,
      kind TEXT,
      icon TEXT,
      entryFile TEXT,
      installedAt TEXT,
      enabled INTEGER DEFAULT 1
    )
  `);

  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL DEFAULT 0)");
  db.run("INSERT INTO schema_version (version) VALUES (1)");

  return db;
}

/**
 * Helper: get column names for the skills table via PRAGMA.
 */
function getSkillsColumns(db: Database): string[] {
  const cols: string[] = [];
  const stmt = db.prepare("PRAGMA table_info(skills)");
  try {
    while (stmt.step()) {
      const row = stmt.getAsObject() as { name: string };
      cols.push(row.name);
    }
  } finally {
    stmt.free();
  }
  return cols;
}

/**
 * Helper: check whether the four runtime columns exist in the skills table.
 */
function hasRuntimeColumns(db: Database): boolean {
  const cols = new Set(getSkillsColumns(db));
  return (
    cols.has("runtimePattern") &&
    cols.has("runtimeExecutor") &&
    cols.has("requiredTools") &&
    cols.has("requiredPermissions")
  );
}

describe("migration 002 — self-healing repair", () => {
  describe("repairIfMissing (standalone)", () => {
    it("adds missing columns when called on a damaged DB", () => {
      const m002 = migrations.find((m) => m.id === 2);
      expect(m002).toBeDefined();
      expect(typeof m002!.repairIfMissing).toBe("function");

      const db = createDamagedDb();
      expect(hasRuntimeColumns(db)).toBe(false);

      m002!.repairIfMissing!(db);

      expect(hasRuntimeColumns(db)).toBe(true);
      // schema_version must remain untouched
      const version = db.exec("SELECT MAX(version) FROM schema_version");
      expect(version[0].values[0][0]).toBe(2);
    });

    it("is a no-op when columns already exist", () => {
      const m002 = migrations.find((m) => m.id === 2);
      expect(m002).toBeDefined();
      expect(typeof m002!.repairIfMissing).toBe("function");

      const db = createHealthyDb();
      expect(hasRuntimeColumns(db)).toBe(true);

      // Capture column list before
      const colsBefore = getSkillsColumns(db);

      m002!.repairIfMissing!(db);

      // Column list must be unchanged
      expect(getSkillsColumns(db)).toEqual(colsBefore);
      expect(hasRuntimeColumns(db)).toBe(true);
    });

    it("is safe to call multiple times (idempotent)", () => {
      const m002 = migrations.find((m) => m.id === 2);

      const db = createDamagedDb();

      // Call repair 3 times
      m002!.repairIfMissing!(db);
      m002!.repairIfMissing!(db);
      m002!.repairIfMissing!(db);

      expect(hasRuntimeColumns(db)).toBe(true);

      // Each column should appear exactly once in PRAGMA table_info
      const cols = getSkillsColumns(db);
      const runtimePatternCount = cols.filter((c) => c === "runtimePattern").length;
      expect(runtimePatternCount).toBe(1);
    });
  });

  describe("runMigrations integration", () => {
    it("Scenario 1: DB at version 2 with missing columns gets repaired", () => {
      const db = createDamagedDb();
      expect(hasRuntimeColumns(db)).toBe(false);

      const result = runMigrations(db);

      // No normal migrations should have been applied (already at version 2)
      expect(result.applied).toEqual([]);
      // But the repair hook should have added the columns
      expect(hasRuntimeColumns(db)).toBe(true);

      // schema_version must still be 2
      const version = db.exec("SELECT MAX(version) FROM schema_version");
      expect(version[0].values[0][0]).toBe(2);
    });

    it("Scenario 2: DB at version 2 with columns present is unchanged", () => {
      const db = createHealthyDb();
      expect(hasRuntimeColumns(db)).toBe(true);

      const colsBefore = getSkillsColumns(db);

      const result = runMigrations(db);

      expect(result.applied).toEqual([]);
      expect(getSkillsColumns(db)).toEqual(colsBefore);
      expect(hasRuntimeColumns(db)).toBe(true);
    });

    it("Scenario 3: DB at version 1 runs normal migration and has columns", () => {
      const db = createVersion1Db();
      expect(hasRuntimeColumns(db)).toBe(false);

      const result = runMigrations(db);

      // Migration 002 should have been applied
      expect(result.applied).toContain(2);

      // Columns should now exist
      expect(hasRuntimeColumns(db)).toBe(true);

      // Version should now be 2
      const version = db.exec("SELECT MAX(version) FROM schema_version");
      expect(version[0].values[0][0]).toBe(2);
    });

    it("Scenario 4: Existing skill rows survive after repair", () => {
      const db = createDamagedDb();

      // Insert a skill before repair
      db.run(
        `INSERT INTO skills (id, name, description, category, version, kind, icon, enabled)
         VALUES ('test-skill-1', 'Test Skill', 'A test', 'utilities', '1.0.0', 'imported', '🧪', 1)`,
      );
      db.run(
        `INSERT INTO skills (id, name, description, category, version, kind, icon, enabled)
         VALUES ('test-skill-2', 'Another Skill', 'Another', 'tools', '2.0.0', 'builtin', '🔧', 1)`,
      );

      // Run repair
      runMigrations(db);

      // Columns exist
      expect(hasRuntimeColumns(db)).toBe(true);

      // Rows survive intact, new columns are NULL (nullable)
      const rows = db.exec("SELECT id, name, runtimePattern, runtimeExecutor FROM skills ORDER BY id");
      expect(rows[0].values).toHaveLength(2);
      expect(rows[0].values[0]).toEqual(["test-skill-1", "Test Skill", null, null]);
      expect(rows[0].values[1]).toEqual(["test-skill-2", "Another Skill", null, null]);

      // All original columns still have correct values
      const fullRows = db.exec("SELECT id, name, description, category, version, kind, icon, enabled FROM skills ORDER BY id");
      expect(fullRows[0].values[0]).toEqual([
        "test-skill-1",
        "Test Skill",
        "A test",
        "utilities",
        "1.0.0",
        "imported",
        "🧪",
        1,
      ]);
    });
  });

  describe("edge cases", () => {
    it("repairIfMissing does not change schema_version", () => {
      const m002 = migrations.find((m) => m.id === 2);

      const db = createDamagedDb();
      const versionBefore = db.exec("SELECT MAX(version) FROM schema_version")[0].values[0][0];

      m002!.repairIfMissing!(db);

      const versionAfter = db.exec("SELECT MAX(version) FROM schema_version")[0].values[0][0];
      expect(versionAfter).toBe(versionBefore);
    });

    it("runMigrations twice is stable", () => {
      const db = createDamagedDb();

      // First run should repair
      runMigrations(db);
      expect(hasRuntimeColumns(db)).toBe(true);

      const colsAfterFirst = getSkillsColumns(db);

      // Second run should be a no-op
      runMigrations(db);
      expect(getSkillsColumns(db)).toEqual(colsAfterFirst);
      expect(hasRuntimeColumns(db)).toBe(true);
    });

    it("repairIfMissing handles DB with no skills table gracefully", () => {
      const m002 = migrations.find((m) => m.id === 2);
      const db = createDb();

      // No skills table exists yet — repairIfMissing should not crash
      expect(() => {
        m002!.repairIfMissing!(db);
      }).not.toThrow();
    });
  });
});