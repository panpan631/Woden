/**
 * Phase Skill-0: Tests for database/skillRepository.ts
 *
 * Tests the SkillRepository which persists skill metadata using SQLite.
 * Follows the same mock pattern as vaultRepository.test.ts.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { SkillRepository } from "../database/skillRepository";
import type { SkillDefinition } from "../shared/skills/types";

// ── Mock sql.js ───────────────────────────────────────────────────────────────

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
      let rows: Record<string, unknown>[] = [];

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
          rows = [];
          rows.push(...r);
          stepCount = 0;
        },
      };

      return stmt;
    }

    const mockRun = vi.fn();
    const mockClose = vi.fn();
    const mockPrepare = vi.fn((_sql: string) => createMockStatement());
    const mockExport = vi.fn(() => new Uint8Array());

    const mockDb = {
      run: mockRun,
      prepare: mockPrepare,
      close: mockClose,
      export: mockExport,
    };

    function getMockDatabase() {
      return mockDb;
    }

    function resetMockDatabase() {
      mockRun.mockReset();
      mockClose.mockReset();
      mockPrepare.mockReset();
      mockExport.mockReset();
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

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("SkillRepository", () => {
  let repo: SkillRepository;

  beforeEach(async () => {
    repo = await SkillRepository.open();
  });

  // ── 1. Lists installed skills ──────────────────────────────────────────────

  it("lists installed skills (empty by default in test)", async () => {
    const db = getMockDatabase();
    db.prepare.mockImplementation((_sql: string) => {
      const stmt = createMockStatement();
      return stmt; // no rows = empty list
    });

    const skills = await repo.list();
    expect(skills).toEqual([]);
  });

  it("lists installed skills with data", async () => {
    const db = getMockDatabase();
    db.prepare.mockImplementation((sql: string) => {
      const stmt = createMockStatement();
      // Return built-in skill rows when queried
      if (sql.includes("SELECT * FROM skills")) {
        stmt.setRows([
          {
            id: "pm_thinking",
            name: "产品思考框架",
            description: "产品经理全流程思考工具，覆盖构建与分析两种模式",
            category: "产品",
            version: "1.0.0",
            kind: "built-in",
            icon: "🧠",
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          },
        ]);
      }
      return stmt;
    });

    const skills = await repo.list();
    expect(skills).toHaveLength(1);
    expect(skills[0].id).toBe("pm_thinking");
    expect(skills[0].name).toBe("产品思考框架");
    expect(skills[0].kind).toBe("built-in");
  });

  // ── 2. Gets skill by id ────────────────────────────────────────────────────

  it("gets skill by id", async () => {
    const db = getMockDatabase();
    db.prepare.mockImplementation((sql: string) => {
      const stmt = createMockStatement();
      if (sql.includes("SELECT * FROM skills WHERE id = ?")) {
        stmt.setRows([
          {
            id: "pm_thinking",
            name: "产品思考框架",
            description: "产品经理全流程思考工具",
            category: "产品",
            version: "1.0.0",
            kind: "built-in",
            icon: "🧠",
            entryFile: null,
            installedAt: "2025-01-01T00:00:00.000Z",
            enabled: 1,
          },
        ]);
      }
      return stmt;
    });

    const skill = await repo.get("pm_thinking");
    expect(skill).not.toBeNull();
    expect(skill!.id).toBe("pm_thinking");
    expect(skill!.name).toBe("产品思考框架");
  });

  // ── 3. Built-in skills are NOT stored in the database ──────────────────────

  it("does NOT seed built-in skills into the database", async () => {
    // The SkillRepository no longer seeds built-in skills.
    // Official/built-in skill definitions live in shared/skills/builtins/,
    // not in the database. list() returns only custom/imported skills.

    const db = getMockDatabase();
    db.prepare.mockImplementation((_sql: string) => {
      const stmt = createMockStatement();
      // No built-in rows in the skills table
      return stmt;
    });

    const skills = await repo.list();
    expect(skills).toEqual([]);

    // Verify no INSERT for built-in skills was attempted
    // CREATE TABLE calls are fine, but no INSERT should happen
    const insertCalls = db.run.mock.calls.filter(
      (call: string[]) => typeof call[0] === 'string' && call[0].includes('INSERT INTO skills')
    );
    expect(insertCalls.length).toBe(0);
  });

  // ── 4. Hide/unhide official skills work without DB skill row ───────────────

  it("hideOfficialSkill returns true and calls INSERT INTO hidden_official_skills", async () => {
    // Official skills are in the registry, not DB. Hiding should still work
    // via the hidden_official_skills table.
    const db = getMockDatabase();
    db.run.mockClear(); // Reset only run calls for this test

    const result = await repo.hideOfficialSkill("pm_thinking");
    expect(result).toBe(true);

    // Verify INSERT was issued with the correct skill_id
    const insertCalls = db.run.mock.calls.filter(
      (call: unknown[]) =>
        typeof call[0] === "string" && (call[0] as string).includes("INSERT OR IGNORE INTO hidden_official_skills"),
    );
    expect(insertCalls.length).toBe(1);
    // db.run(sql, [id, isoDate]) -> second arg is an array
    const params = insertCalls[0][1] as string[];
    expect(params[0]).toBe("pm_thinking");
  });

  it("listHiddenOfficialSkillIds returns IDs from the hidden table", async () => {
    const db = getMockDatabase();
    db.prepare.mockImplementation((sql: string) => {
      const stmt = createMockStatement();
      if (sql.includes("SELECT skill_id FROM hidden_official_skills")) {
        stmt.setRows([
          { skill_id: "pm_thinking" },
          { skill_id: "another_skill" },
        ]);
      }
      return stmt;
    });

    const hiddenIds = await repo.listHiddenOfficialSkillIds();
    expect(hiddenIds).toContain("pm_thinking");
    expect(hiddenIds).toContain("another_skill");
    expect(hiddenIds.length).toBe(2);
  });

  it("unhideOfficialSkill calls DELETE on hidden_official_skills", async () => {
    const db = getMockDatabase();
    // Mock that the skill IS hidden (returns a row)
    db.prepare.mockImplementation((sql: string) => {
      const stmt = createMockStatement();
      if (sql.includes("SELECT skill_id FROM hidden_official_skills WHERE skill_id = ?")) {
        stmt.setRows([{ skill_id: "pm_thinking" }]);
      }
      return stmt;
    });
    db.run.mockClear();

    const result = await repo.unhideOfficialSkill("pm_thinking");
    expect(result).toBe(true);

    const deleteCalls = db.run.mock.calls.filter(
      (call: string[]) =>
        typeof call[0] === "string" && call[0].includes("DELETE FROM hidden_official_skills"),
    );
    expect(deleteCalls.length).toBe(1);
  });

  // ── 5. Returns null for unknown skill id ───────────────────────────────────

  it("returns null for unknown skill id", async () => {
    const db = getMockDatabase();
    db.prepare.mockImplementation((_sql: string) => {
      const stmt = createMockStatement();
      return stmt; // no rows = not found
    });

    const skill = await repo.get("non-existent-skill");
    expect(skill).toBeNull();
  });

});