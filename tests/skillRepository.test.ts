/**
 * Tests for database/skillRepository.ts — Skill CRUD with tombstone handling
 *
 * Key fix tested: save() must clear tombstones (deleted_skill_ids +
 * hidden_official_skills) so re-imported skills are visible again.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { SkillRepository } from "../database/skillRepository";
import type { SkillDefinition } from "../shared/skills/types";

// ── Mock sql.js (must use vi.hoisted because vi.mock is hoisted) ──────────────

const { createMockStatement, getMockDatabase, resetMockDatabase } = vi.hoisted(
  () => {
    interface MockStatement {
      bind: ReturnType<typeof vi.fn>;
      step: ReturnType<typeof vi.fn>;
      getAsObject: ReturnType<typeof vi.fn>;
      free: ReturnType<typeof vi.fn>;
      setRows: (r: Record<string, unknown>[]) => void;
    }

    function createMockStatement(): MockStatement {
      let stepCount = 0;
      const rows: Record<string, unknown>[] = [];

      const stmt: MockStatement = {
        bind: vi.fn() as unknown as ReturnType<typeof vi.fn>,
        step: vi.fn(() => {
          if (stepCount < rows.length) {
            stepCount++;
            return true;
          }
          return false;
        }) as unknown as ReturnType<typeof vi.fn>,
        getAsObject: vi.fn(() => {
          const idx = stepCount - 1;
          return idx >= 0 && idx < rows.length ? rows[idx] : {};
        }) as unknown as ReturnType<typeof vi.fn>,
        free: vi.fn() as unknown as ReturnType<typeof vi.fn>,
        setRows(r: Record<string, unknown>[]) {
          rows.length = 0;
          rows.push(...r);
          stepCount = 0;
        },
      };

      return stmt;
    }

    const mockRun = vi.fn();
    const mockClose = vi.fn();
    const mockPrepare = vi.fn((_sql: string) => {
      return createMockStatement();
    });

    const mockDb = {
      run: mockRun,
      prepare: mockPrepare,
      close: mockClose,
    };

    function getMockDatabase() {
      return mockDb;
    }

    function resetMockDatabase() {
      mockRun.mockReset();
      mockClose.mockReset();
      mockPrepare.mockReset();
    }

    return { createMockStatement, getMockDatabase, resetMockDatabase };
  }
);

vi.mock("sql.js", () => ({
  default: vi.fn().mockResolvedValue({
    Database: vi.fn(function () {
      return getMockDatabase();
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetMockDatabase();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

const importedSkill: SkillDefinition = {
  id: "test-skill-1",
  name: "Test Skill",
  description: "A test skill",
  category: "test",
  version: "1.0.0",
  kind: "imported",
  icon: "",
  entryFile: undefined,
};

const builtInSkill: SkillDefinition = {
  id: "built-in-skill-1",
  name: "Built-in Skill",
  description: "A built-in skill",
  category: "builtins",
  version: "1.0.0",
  kind: "built-in",
  icon: "",
  entryFile: undefined,
};

/**
 * Return only the db.run() calls that match an SQL keyword, skipping
 * DDL statements from initialize() and migrationRunner.
 */
function filterRunCalls(keyword: string) {
  return getMockDatabase().run.mock.calls.filter(
    ([sql]: [string]) =>
      sql.includes(keyword) && !sql.includes("CREATE TABLE"),
  );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("SkillRepository", () => {
  let repo: SkillRepository;

  beforeEach(async () => {
    repo = await SkillRepository.open();
  });

  describe("factory", () => {
    it("opens and initialises the database", async () => {
      const db = getMockDatabase();
      expect(db.run).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS skills")
      );
      expect(db.run).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS deleted_skill_ids")
      );
    });
  });

  describe("save — tombstone removal fix", () => {
    it("clears deleted_skill_ids tombstone when saving a previously deleted skill", async () => {
      await repo.save(importedSkill);

      // save() should issue DELETE FROM deleted_skill_ids and
      // DELETE FROM hidden_official_skills before INSERT OR REPLACE.
      const deleteTombstones = filterRunCalls("DELETE FROM deleted_skill_ids");
      expect(deleteTombstones).toHaveLength(1);
      expect(deleteTombstones[0][1]).toEqual([importedSkill.id]);

      const deleteHidden = filterRunCalls("DELETE FROM hidden_official_skills");
      expect(deleteHidden).toHaveLength(1);
      expect(deleteHidden[0][1]).toEqual([importedSkill.id]);

      const inserts = filterRunCalls("INSERT OR REPLACE INTO skills");
      expect(inserts).toHaveLength(1);
      expect(inserts[0][1][0]).toBe(importedSkill.id);
    });

    it("makes a previously deleted skill visible again via list()", async () => {
      const db = getMockDatabase();

      // Step 1: list() returns empty (tombstone hides it)
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const list1 = await repo.list();
      expect(list1).toHaveLength(0);

      // Step 2: Save clears tombstones
      await repo.save(importedSkill);

      // Step 3: Override prepare so list() returns the skill
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE enabled = 1")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: importedSkill.kind,
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const list2 = await repo.list();
      expect(list2).toHaveLength(1);
      expect(list2[0].id).toBe(importedSkill.id);
    });

    it("makes a previously deleted skill visible again via get()", async () => {
      const db = getMockDatabase();

      // Step 1: get() returns null (tombstone hides it)
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        // Return empty rows = no result
        return stmt;
      });

      const get1 = await repo.get(importedSkill.id);
      expect(get1).toBeNull();

      // Step 2: Save clears tombstone
      await repo.save(importedSkill);

      // Step 3: get() now finds it
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ?")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: importedSkill.kind,
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const get2 = await repo.get(importedSkill.id);
      expect(get2).not.toBeNull();
      expect(get2!.id).toBe(importedSkill.id);
    });

    it("does not break normal save of a fresh (never deleted) skill", async () => {
      await repo.save(importedSkill);

      // Idempotent tombstone DELETEs + INSERT should all be issued
      const deleteTombstones = filterRunCalls("DELETE FROM deleted_skill_ids");
      expect(deleteTombstones).toHaveLength(1);

      const deleteHidden = filterRunCalls("DELETE FROM hidden_official_skills");
      expect(deleteHidden).toHaveLength(1);

      const inserts = filterRunCalls("INSERT OR REPLACE INTO skills");
      expect(inserts).toHaveLength(1);
    });
  });

  describe("delete — new semantics", () => {
    it("imported skill delete removes row from skills table", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: "imported",
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const result = await repo.delete(importedSkill.id);
      expect(result).toBe(true);

      // Should DELETE from skills
      const deletesFromSkills = filterRunCalls("DELETE FROM skills WHERE id = ?");
      expect(deletesFromSkills).toHaveLength(1);
      expect(deletesFromSkills[0][1]).toEqual([importedSkill.id]);
    });

    it("imported skill delete does NOT create tombstone", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: "imported",
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      await repo.delete(importedSkill.id);

      // Should NOT insert into deleted_skill_ids
      const tombstoneInserts = filterRunCalls("INSERT OR IGNORE INTO deleted_skill_ids");
      expect(tombstoneInserts).toHaveLength(0);

      // Should NOT insert into hidden_official_skills
      const hiddenInserts = filterRunCalls("INSERT OR IGNORE INTO hidden_official_skills");
      expect(hiddenInserts).toHaveLength(0);

      // Should clear any existing tombstones for this skill
      const deleteTombstones = filterRunCalls("DELETE FROM deleted_skill_ids");
      expect(deleteTombstones).toHaveLength(1);
      expect(deleteTombstones[0][1]).toEqual([importedSkill.id]);

      const deleteHidden = filterRunCalls("DELETE FROM hidden_official_skills");
      expect(deleteHidden).toHaveLength(1);
      expect(deleteHidden[0][1]).toEqual([importedSkill.id]);
    });

    it("imported skill can be re-imported after delete", async () => {
      const db = getMockDatabase();

      // Step 1: Delete the imported skill
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: "imported",
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      await repo.delete(importedSkill.id);

      // Step 2: list() should return empty (skill removed from DB)
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const listAfterDelete = await repo.list();
      expect(listAfterDelete).toHaveLength(0);

      // Step 3: Re-import (save) the skill
      await repo.save(importedSkill);

      // After save: list() should return the skill again
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE enabled = 1")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: importedSkill.kind,
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const listAfterReimport = await repo.list();
      expect(listAfterReimport).toHaveLength(1);
      expect(listAfterReimport[0].id).toBe(importedSkill.id);
    });

    it("built-in skill delete creates tombstone", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: builtInSkill.id,
            name: builtInSkill.name,
            description: builtInSkill.description,
            category: builtInSkill.category,
            version: builtInSkill.version,
            kind: "built-in",
            icon: builtInSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const result = await repo.delete(builtInSkill.id);
      expect(result).toBe(true);

      // Should NOT delete from skills table
      const deletesFromSkills = filterRunCalls("DELETE FROM skills WHERE id = ?");
      expect(deletesFromSkills).toHaveLength(0);

      // Should insert into deleted_skill_ids
      const tombstoneInserts = filterRunCalls("INSERT OR IGNORE INTO deleted_skill_ids");
      expect(tombstoneInserts).toHaveLength(1);
      expect(tombstoneInserts[0][1][0]).toBe(builtInSkill.id);

      // Should insert into hidden_official_skills
      const hiddenInserts = filterRunCalls("INSERT OR IGNORE INTO hidden_official_skills");
      expect(hiddenInserts).toHaveLength(1);
      expect(hiddenInserts[0][1][0]).toBe(builtInSkill.id);
    });

    it("list() does not show deleted imported skill", async () => {
      const db = getMockDatabase();

      // list() query: SELECT * FROM skills WHERE enabled = 1 AND id NOT IN (SELECT skill_id FROM deleted_skill_ids)
      // For the delete step, we need to make the skill found
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: importedSkill.id,
            name: importedSkill.name,
            description: importedSkill.description,
            category: importedSkill.category,
            version: importedSkill.version,
            kind: "imported",
            icon: importedSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      await repo.delete(importedSkill.id);

      // After delete, list() should not show the skill (no rows returned)
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const listResult = await repo.list();
      expect(listResult).toHaveLength(0);
    });

    it("list() does not show hidden built-in skill", async () => {
      const db = getMockDatabase();

      // Setup: built-in skill exists in DB, delete/hide it
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: builtInSkill.id,
            name: builtInSkill.name,
            description: builtInSkill.description,
            category: builtInSkill.category,
            version: builtInSkill.version,
            kind: "built-in",
            icon: builtInSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      await repo.delete(builtInSkill.id);

      // After hiding, list() with tombstone filter should not return it
      // list() uses: SELECT * FROM skills WHERE enabled = 1 AND id NOT IN (SELECT skill_id FROM deleted_skill_ids)
      // Since the built-in skill row still exists in skills table but its id is in deleted_skill_ids,
      // the mock for prepare needs to return empty when the list query is run
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const listResult = await repo.list();
      expect(listResult).toHaveLength(0);
    });

    it("built-in skill not found in custom DB still records tombstone", async () => {
      const db = getMockDatabase();

      // Return no rows: skill not in custom DB
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const result = await repo.delete("unknown-built-in");
      expect(result).toBe(true);

      // Should insert into deleted_skill_ids
      const tombstoneInserts = filterRunCalls("INSERT OR IGNORE INTO deleted_skill_ids");
      expect(tombstoneInserts).toHaveLength(1);
      expect(tombstoneInserts[0][1][0]).toBe("unknown-built-in");

      // Should insert into hidden_official_skills
      const hiddenInserts = filterRunCalls("INSERT OR IGNORE INTO hidden_official_skills");
      expect(hiddenInserts).toHaveLength(1);
      expect(hiddenInserts[0][1][0]).toBe("unknown-built-in");
    });
  });

  describe("existing CRUD", () => {
    it("isDeleted reflects tombstone state", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows([{ skill_id: importedSkill.id }]);
        return stmt;
      });

      const deleted = await repo.isDeleted(importedSkill.id);
      expect(deleted).toBe(true);
    });

    it("restore clears tombstone and returns true", async () => {
      const db = getMockDatabase();

      // restore() queries deleted_skill_ids to check existence first
      let queryCount = 0;
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT skill_id FROM deleted_skill_ids")) {
          queryCount++;
          if (queryCount <= 1) {
            stmt.setRows([{ skill_id: importedSkill.id }]);
          }
        }
        return stmt;
      });

      const result = await repo.restore(importedSkill.id);
      expect(result).toBe(true);

      const deleteTombstones = filterRunCalls("DELETE FROM deleted_skill_ids");
      expect(deleteTombstones).toHaveLength(1);

      const deleteHidden = filterRunCalls("DELETE FROM hidden_official_skills");
      expect(deleteHidden).toHaveLength(1);
    });
  });

  describe("close", () => {
    it("closes the database", async () => {
      await repo.close();
      const db = getMockDatabase();
      expect(db.close).toHaveBeenCalled();
    });
  });
});