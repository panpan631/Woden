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

const sampleSkill: SkillDefinition = {
  id: "test-skill-1",
  name: "Test Skill",
  description: "A test skill",
  category: "test",
  version: "1.0.0",
  kind: "imported",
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
      await repo.save(sampleSkill);

      // save() should issue DELETE FROM deleted_skill_ids and
      // DELETE FROM hidden_official_skills before INSERT OR REPLACE.
      const deleteTombstones = filterRunCalls("DELETE FROM deleted_skill_ids");
      expect(deleteTombstones).toHaveLength(1);
      expect(deleteTombstones[0][1]).toEqual([sampleSkill.id]);

      const deleteHidden = filterRunCalls("DELETE FROM hidden_official_skills");
      expect(deleteHidden).toHaveLength(1);
      expect(deleteHidden[0][1]).toEqual([sampleSkill.id]);

      const inserts = filterRunCalls("INSERT OR REPLACE INTO skills");
      expect(inserts).toHaveLength(1);
      expect(inserts[0][1][0]).toBe(sampleSkill.id);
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
      await repo.save(sampleSkill);

      // Step 3: Override prepare so list() returns the skill
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE enabled = 1")) {
          stmt.setRows([{
            id: sampleSkill.id,
            name: sampleSkill.name,
            description: sampleSkill.description,
            category: sampleSkill.category,
            version: sampleSkill.version,
            kind: sampleSkill.kind,
            icon: sampleSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const list2 = await repo.list();
      expect(list2).toHaveLength(1);
      expect(list2[0].id).toBe(sampleSkill.id);
    });

    it("makes a previously deleted skill visible again via get()", async () => {
      const db = getMockDatabase();

      // Step 1: get() returns null (tombstone hides it)
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        // Return empty rows = no result
        return stmt;
      });

      const get1 = await repo.get(sampleSkill.id);
      expect(get1).toBeNull();

      // Step 2: Save clears tombstone
      await repo.save(sampleSkill);

      // Step 3: get() now finds it
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ?")) {
          stmt.setRows([{
            id: sampleSkill.id,
            name: sampleSkill.name,
            description: sampleSkill.description,
            category: sampleSkill.category,
            version: sampleSkill.version,
            kind: sampleSkill.kind,
            icon: sampleSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const get2 = await repo.get(sampleSkill.id);
      expect(get2).not.toBeNull();
      expect(get2!.id).toBe(sampleSkill.id);
    });

    it("does not break normal save of a fresh (never deleted) skill", async () => {
      await repo.save(sampleSkill);

      // Idempotent tombstone DELETEs + INSERT should all be issued
      const deleteTombstones = filterRunCalls("DELETE FROM deleted_skill_ids");
      expect(deleteTombstones).toHaveLength(1);

      const deleteHidden = filterRunCalls("DELETE FROM hidden_official_skills");
      expect(deleteHidden).toHaveLength(1);

      const inserts = filterRunCalls("INSERT OR REPLACE INTO skills");
      expect(inserts).toHaveLength(1);
    });
  });

  describe("existing CRUD", () => {
    it("delete records tombstone", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM skills WHERE id = ? AND enabled = 1")) {
          stmt.setRows([{
            id: sampleSkill.id,
            name: sampleSkill.name,
            description: sampleSkill.description,
            category: sampleSkill.category,
            version: sampleSkill.version,
            kind: "imported",
            icon: sampleSkill.icon,
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          }]);
        }
        return stmt;
      });

      const result = await repo.delete(sampleSkill.id);
      expect(result).toBe(true);

      const inserts = filterRunCalls("INSERT OR IGNORE INTO deleted_skill_ids");
      expect(inserts).toHaveLength(1);

      const deletes = filterRunCalls("DELETE FROM skills WHERE id = ?");
      expect(deletes).toHaveLength(1);
    });

    it("isDeleted reflects tombstone state", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows([{ skill_id: sampleSkill.id }]);
        return stmt;
      });

      const deleted = await repo.isDeleted(sampleSkill.id);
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
            stmt.setRows([{ skill_id: sampleSkill.id }]);
          }
        }
        return stmt;
      });

      const result = await repo.restore(sampleSkill.id);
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