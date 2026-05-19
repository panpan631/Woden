/**
 * Tests for database/vaultRepository.ts — Knowledge Vault CRUD operations
 *
 * The actual VaultRepository uses sql.js (not better-sqlite3).
 * It provides an async factory: VaultRepository.open().
 * Methods: create, get, update, delete, list, search, searchByTag.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { VaultRepository } from "../database/vaultRepository";
import type { VaultSearchResult } from "../shared/types";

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

let currentStatement: ReturnType<typeof createMockStatement> | null = null;

beforeEach(() => {
  vi.clearAllMocks();
  currentStatement = null;
  resetMockDatabase();
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("VaultRepository", () => {
  let repo: VaultRepository;

  beforeEach(async () => {
    // Open a fresh repository backed by the mock database
    repo = await VaultRepository.open();
  });

  describe("factory", () => {
    it("opens and initialises the database", async () => {
      const db = getMockDatabase();
      expect(db.run).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS vault_items")
      );
    });
  });

  describe("CRUD operations", () => {
    it("creates a file item", async () => {
      const createdRow = {
        id: "mock-uuid-1",
        title: "test.md",
        type: "file",
        pathOrUrl: "/vault/test.md",
        tags: JSON.stringify(["tag1", "tag2"]),
        extractedText: "content",
        sourcePath: null,
        createdAt: "2025-01-01T00:00:00.000Z",
        updatedAt: "2025-01-01T00:00:00.000Z",
      };

      // Override prepare to return specific rows for get()
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM vault_items WHERE id = ?")) {
          stmt.setRows([createdRow]);
        }
        return stmt;
      });

      const result = await repo.create({
        title: "test.md",
        type: "file",
        pathOrUrl: "/vault/test.md",
        tags: ["tag1", "tag2"],
        extractedText: "content",
      });

      expect(result).toBeDefined();
      expect(result.title).toBe("test.md");
      expect(result.type).toBe("file");
      expect(result.tags).toEqual(["tag1", "tag2"]);
    });

    it("creates a URL bookmark", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM vault_items WHERE id = ?")) {
          stmt.setRows([{
            id: "mock-uuid-2",
            title: "API Docs",
            type: "url",
            pathOrUrl: "https://example.com/docs",
            tags: "[]",
            extractedText: "",
            sourcePath: null,
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2025-01-01T00:00:00.000Z",
          }]);
        }
        return stmt;
      });

      const result = await repo.create({
        title: "API Docs",
        type: "url",
        pathOrUrl: "https://example.com/docs",
        tags: [],
        extractedText: "",
      });

      expect(result).toBeDefined();
      expect(result.type).toBe("url");
    });

    it("lists all items", async () => {
      const rows = [
        { id: "1", title: "Doc 1", type: "file", pathOrUrl: "/path/1", tags: JSON.stringify(["a", "b"]), extractedText: "", sourcePath: null, createdAt: "", updatedAt: "" },
        { id: "2", title: "Doc 2", type: "url", pathOrUrl: "https://example.com", tags: "[]", extractedText: "", sourcePath: null, createdAt: "", updatedAt: "" },
      ];

      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows(rows);
        return stmt;
      });

      const items = await repo.list();
      expect(items).toHaveLength(2);
      expect(items[0].title).toBe("Doc 1");
      expect(items[1].type).toBe("url");
    });

    it("gets item by id", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM vault_items WHERE id = ?")) {
          stmt.setRows([{
            id: "1", title: "Doc 1", type: "file", pathOrUrl: "/path/1",
            tags: JSON.stringify(["a"]), extractedText: "content", sourcePath: null,
            createdAt: "", updatedAt: "",
          }]);
        }
        return stmt;
      });

      const item = await repo.get("1");
      expect(item).toBeDefined();
      expect(item!.title).toBe("Doc 1");
    });

    it("returns null for non-existent item", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        return stmt;
      });

      const item = await repo.get("999");
      expect(item).toBeNull();
    });

    it("deletes an item", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      await expect(repo.delete("1")).resolves.toBeUndefined();
      expect(db.run).toHaveBeenCalledWith(
        expect.stringContaining("DELETE FROM vault_items"),
        expect.arrayContaining(["1"])
      );
    });

    it("updates an item", async () => {
      const existingRow = {
        id: "1", title: "Old Doc", type: "file", pathOrUrl: "/path/1",
        tags: JSON.stringify(["a"]), extractedText: "old", sourcePath: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
      };
      const updatedRow = {
        ...existingRow,
        title: "Updated Doc",
        tags: JSON.stringify(["a", "b", "c"]),
        updatedAt: "2025-01-02T00:00:00.000Z",
      };

      let getCallCount = 0;
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM vault_items WHERE id = ?")) {
          getCallCount++;
          stmt.setRows(getCallCount === 1 ? [existingRow] : [updatedRow]);
        }
        return stmt;
      });

      const result = await repo.update("1", {
        title: "Updated Doc",
        tags: ["a", "b", "c"],
      });

      expect(result).toBeDefined();
      expect(result.title).toBe("Updated Doc");
      expect(result.tags).toEqual(["a", "b", "c"]);
    });

    it("throws when updating non-existent item", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      await expect(
        repo.update("999", { title: "Nope" })
      ).rejects.toThrow("not found");
    });
  });

  describe("search", () => {
    it("searches by keyword in title and content", async () => {
      const rows = [{
        id: "1", title: "Electron Guide", type: "file", pathOrUrl: "/vault/electron.md",
        tags: JSON.stringify(["electron"]), extractedText: "How to use Electron",
        sourcePath: null, createdAt: "", updatedAt: "",
      }];

      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows(rows);
        return stmt;
      });

      const results = await repo.search({ query: "Electron" });
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].item.title).toContain("Electron");
      expect(results[0].score).toBeGreaterThan(0);
    });

    it("returns empty array for no matches", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const results = await repo.search({ query: "nonexistent" });
      expect(results).toEqual([]);
    });

    it("returns sensible result types", async () => {
      const rows = [{
        id: "1", title: "Guide", type: "file", pathOrUrl: "/path",
        tags: JSON.stringify(["tutorial"]), extractedText: "Some content",
        sourcePath: null, createdAt: "", updatedAt: "",
      }];

      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows(rows);
        return stmt;
      });

      const results: VaultSearchResult[] = await repo.search({ query: "Guide" });
      expect(results[0]).toHaveProperty("item");
      expect(results[0]).toHaveProperty("snippet");
      expect(results[0]).toHaveProperty("score");
    });
  });

  describe("searchByTag", () => {
    it("searches items by tag", async () => {
      const rows = [{
        id: "1", title: "Electron Guide", type: "file", pathOrUrl: "/vault/electron.md",
        tags: JSON.stringify(["electron", "guide"]), extractedText: "",
        sourcePath: null, createdAt: "", updatedAt: "",
      }];

      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows(rows);
        return stmt;
      });

      const items = await repo.searchByTag("electron");
      expect(items).toHaveLength(1);
      expect(items[0].tags).toContain("electron");
    });
  });

  describe("listTags", () => {
    it("returns all unique tags sorted", async () => {
      const rows = [
        { id: "1", title: "Doc 1", type: "file", pathOrUrl: "/p1", tags: JSON.stringify(["a", "b"]), extractedText: "", sourcePath: null, createdAt: "", updatedAt: "" },
        { id: "2", title: "Doc 2", type: "file", pathOrUrl: "/p2", tags: JSON.stringify(["b", "c"]), extractedText: "", sourcePath: null, createdAt: "", updatedAt: "" },
        { id: "3", title: "Doc 3", type: "file", pathOrUrl: "/p3", tags: JSON.stringify(["a"]), extractedText: "", sourcePath: null, createdAt: "", updatedAt: "" },
      ];

      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        const stmt = createMockStatement();
        stmt.setRows(rows);
        return stmt;
      });

      const tags = await repo.listTags();
      expect(tags).toEqual(["a", "b", "c"]);
    });

    it("returns empty array when no items have tags", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      const tags = await repo.listTags();
      expect(tags).toEqual([]);
    });
  });

  describe("updateContent", () => {
    it("updates extractedText and bumps updatedAt", async () => {
      const existingRow = {
        id: "1", title: "Doc", type: "file", pathOrUrl: "/p1",
        tags: "[]", extractedText: "old", sourcePath: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
      };
      const updatedRow = {
        ...existingRow,
        extractedText: "new content",
        updatedAt: "2025-01-02T00:00:00.000Z",
      };

      let getCallCount = 0;
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM vault_items WHERE id = ?")) {
          getCallCount++;
          stmt.setRows(getCallCount === 1 ? [existingRow] : [updatedRow]);
        }
        return stmt;
      });

      const result = await repo.updateContent("1", "new content");
      expect(result).toBeDefined();
      expect(result.extractedText).toBe("new content");
      expect(new Date(result.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(existingRow.updatedAt).getTime()
      );
    });

    it("throws on non-existent item", async () => {
      const db = getMockDatabase();
      db.prepare.mockImplementation((_sql: string) => {
        return createMockStatement();
      });

      await expect(repo.updateContent("999", "content")).rejects.toThrow("not found");
    });
  });

  describe("reparseFile", () => {
    it("updates title and extractedText via update", async () => {
      const existingRow = {
        id: "1", title: "old.md", type: "file", pathOrUrl: "/p1/old.md",
        tags: "[]", extractedText: "old content", sourcePath: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
      };
      const updatedRow = {
        ...existingRow,
        title: "new.md",
        extractedText: "new parsed content",
        updatedAt: "2025-01-02T00:00:00.000Z",
      };

      let getCallCount = 0;
      const db = getMockDatabase();
      db.prepare.mockImplementation((sql: string) => {
        const stmt = createMockStatement();
        if (sql.includes("SELECT * FROM vault_items WHERE id = ?")) {
          getCallCount++;
          stmt.setRows(getCallCount === 1 ? [existingRow] : [updatedRow]);
        }
        return stmt;
      });

      const result = await repo.reparseFile("1", { title: "new.md", extractedText: "new parsed content" });
      expect(result).toBeDefined();
      expect(result.title).toBe("new.md");
      expect(result.extractedText).toBe("new parsed content");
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
