/**
 * runtimeReadOnlyExecutor.test.ts — Tests for read-only execution engine.
 *
 * Verifies:
 * 1. Reads text files successfully
 * 2. Returns structured ReadOnlyExecutionResult
 * 3. Handles non-existent files gracefully
 * 4. Filters by allowed extensions
 * 5. Enforces max file size
 * 6. Recursively collects folder files
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fs/promises before importing executor
const { mockReadFile, mockStat, mockReaddir } = vi.hoisted(() => ({
  mockReadFile: vi.fn(),
  mockStat: vi.fn(),
  mockReaddir: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
  default: {
    readFile: mockReadFile,
    stat: mockStat,
    readdir: mockReaddir,
  },
  readFile: mockReadFile,
  stat: mockStat,
  readdir: mockReaddir,
}));

import { executeReadOnly } from "../main/services/runtimeReadOnlyExecutor";

beforeEach(() => {
  vi.clearAllMocks();
});

// ── Helpers ─────────────────────────────────────────────────────────────────

function mockFileStat(isFile = true, size = 100) {
  return { isFile: () => isFile, size };
}

// ── Successful single file read ─────────────────────────────────────────────

describe("successful reads", () => {
  it("reads a .ts file and returns inspection result", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 50));
    mockReadFile.mockResolvedValue("const x = 1;\n");

    const result = await executeReadOnly(["/workspace/test.ts"], []);

    expect(result.totalFiles).toBe(1);
    expect(result.totalBytes).toBe(50);
    expect(result.inspectedFiles[0].filePath).toContain("test.ts");
    expect(result.inspectedFiles[0].extension).toBe(".ts");
    expect(result.inspectedFiles[0].contentSnippet).toBe("const x = 1;\n");
    expect(result.inspectedFiles[0].lines).toBe(2);
    expect(result.errors).toHaveLength(0);
  });

  it("reads a .md file and returns inspection result", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 30));
    mockReadFile.mockResolvedValue("# Hello\nWorld\n");

    const result = await executeReadOnly(["/workspace/README.md"], []);

    expect(result.totalFiles).toBe(1);
    expect(result.inspectedFiles[0].extension).toBe(".md");
    expect(result.inspectedFiles[0].contentSnippet).toContain("Hello");
    expect(result.errors).toHaveLength(0);
  });

  it("reads multiple files", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 20));
    mockReadFile.mockResolvedValue("content");

    const result = await executeReadOnly(
      ["/workspace/a.ts", "/workspace/b.ts"],
      [],
    );

    expect(result.totalFiles).toBe(2);
    expect(result.inspectedFiles).toHaveLength(2);
  });
});

// ── Extension filtering ─────────────────────────────────────────────────────

describe("extension filtering", () => {
  it("skips files with disallowed extensions", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 50));

    const result = await executeReadOnly(["/workspace/file.exe"], []);

    expect(result.totalFiles).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("跳过");
    expect(result.errors[0]).toContain(".exe");
  });

  it("skips files with .dll extension", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 100));

    const result = await executeReadOnly(["/workspace/lib.dll"], []);

    expect(result.totalFiles).toBe(0);
    expect(result.errors[0]).toContain("跳过");
  });
});

// ── File size enforcement ───────────────────────────────────────────────────

describe("file size enforcement", () => {
  it("skips files larger than 1 MB", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 1024 * 1024 + 1));

    const result = await executeReadOnly(["/workspace/huge.ts"], []);

    expect(result.totalFiles).toBe(0);
    expect(result.errors[0]).toContain("过大");
  });

  it("reads files exactly at 1 MB boundary", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 1024 * 1024));
    mockReadFile.mockResolvedValue("a".repeat(100)); // snippet truncated

    const result = await executeReadOnly(["/workspace/big.ts"], []);

    expect(result.totalFiles).toBe(1);
  });
});

// ── Error handling ──────────────────────────────────────────────────────────

describe("error handling", () => {
  it("handles non-existent file gracefully", async () => {
    mockStat.mockRejectedValue(new Error("ENOENT: no such file"));

    const result = await executeReadOnly(["/workspace/missing.ts"], []);

    expect(result.totalFiles).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("ENOENT");
  });

  it("handles permission denied", async () => {
    mockStat.mockRejectedValue(new Error("EACCES: permission denied"));

    const result = await executeReadOnly(["/workspace/secret.ts"], []);

    expect(result.totalFiles).toBe(0);
    expect(result.errors[0]).toContain("EACCES");
  });

  it("continues after first file error", async () => {
    mockStat
      .mockRejectedValueOnce(new Error("ENOENT")) // first file fails
      .mockResolvedValueOnce(mockFileStat(true, 30)); // second succeeds
    mockReadFile.mockResolvedValue("ok");

    const result = await executeReadOnly(
      ["/workspace/missing.ts", "/workspace/present.ts"],
      [],
    );

    expect(result.totalFiles).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.inspectedFiles[0].filePath).toContain("present.ts");
  });

  it("handles non-file path", async () => {
    mockStat.mockResolvedValue(mockFileStat(false)); // isFile() = false

    const result = await executeReadOnly(["/workspace/dir"], []);

    expect(result.totalFiles).toBe(0);
    expect(result.errors[0]).toContain("跳过不支持的文件类型");
  });
});

// ── Folder enumeration ──────────────────────────────────────────────────────

describe("folder enumeration", () => {
  it("enumerates files in a folder", async () => {
    // stat for the folder itself
    mockStat.mockResolvedValue(mockFileStat(true, 100));
    // readdir returns files
    mockReaddir.mockResolvedValue([
      { name: "file1.ts", isDirectory: () => false, isFile: () => true },
      { name: "file2.ts", isDirectory: () => false, isFile: () => true },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/src"]);

    expect(result.totalFiles).toBe(2);
  });

  it("skips node_modules, .git, dist folders", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 50));
    mockReaddir.mockResolvedValue([
      { name: "node_modules", isDirectory: () => true, isFile: () => false },
      { name: ".git", isDirectory: () => true, isFile: () => false },
      { name: "dist", isDirectory: () => true, isFile: () => false },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/project"]);

    // No files should be enumerated from skipped dirs
    expect(result.inspectedFiles).toHaveLength(0);
  });
});

// ── Summary ─────────────────────────────────────────────────────────────────

describe("summary", () => {
  it("returns a non-empty summary string", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 50));
    mockReadFile.mockResolvedValue("data");

    const result = await executeReadOnly(["/workspace/test.ts"], []);

    expect(result.summary).toBeTruthy();
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.summary).toContain("只读");
  });

  it("summary includes total file count", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 50));
    mockReadFile.mockResolvedValue("data");

    const result = await executeReadOnly(["/workspace/a.ts", "/workspace/b.ts"], []);

    expect(result.summary).toContain("2");
  });
});

// ── Empty input ─────────────────────────────────────────────────────────────

describe("empty input", () => {
  it("handles empty files and empty folders", async () => {
    const result = await executeReadOnly([], []);

    expect(result.totalFiles).toBe(0);
    expect(result.totalBytes).toBe(0);
    expect(result.errors).toHaveLength(0);
    expect(result.summary).toBeTruthy();
  });
});