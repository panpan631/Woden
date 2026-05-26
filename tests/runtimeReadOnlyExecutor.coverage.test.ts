/**
 * runtimeReadOnlyExecutor.coverage.test.ts — Targeted edge-case coverage
 * for read_only execution gaps identified in Runtime v0 validation readiness.
 *
 * Covers:
 * 1. Content exactly at 2000-char boundary (no truncation suffix)
 * 2. Content at 2001 chars (truncation suffix appears)
 * 3. Empty file (0 bytes, content "")
 * 4. Binary-file-extension in folder enumeration (silently skipped)
 * 5. Dot-file (.env) included in folder enumeration
 * 6. Hidden directory (.config/) skipped in folder recursion
 * 7. Duplicate file paths deduplication
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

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

// ── Content boundary tests ──────────────────────────────────────────────────

describe("content size boundary behavior", () => {
  it("exactly 2000 characters does NOT include truncation suffix", async () => {
    const content = "a".repeat(2000);
    mockStat.mockResolvedValue(mockFileStat(true, 2000));
    mockReadFile.mockResolvedValue(content);

    const result = await executeReadOnly(["/workspace/exact-2k.txt"], []);

    expect(result.inspectedFiles[0].contentSnippet).toBe(content);
    expect(result.inspectedFiles[0].contentSnippet).not.toContain("截断");
    expect(result.totalFiles).toBe(1);
  });

  it("2001 characters includes truncation suffix", async () => {
    const content = "a".repeat(2001);
    mockStat.mockResolvedValue(mockFileStat(true, 2001));
    mockReadFile.mockResolvedValue(content);

    const result = await executeReadOnly(["/workspace/over-2k.txt"], []);

    expect(result.inspectedFiles[0].contentSnippet).toContain("截断");
    expect(result.inspectedFiles[0].contentSnippet).toContain("2001");
    expect(result.inspectedFiles[0].contentSnippet).not.toBe(content);
  });

  it("truncation suffix references total character count", async () => {
    const content = "a".repeat(2500);
    mockStat.mockResolvedValue(mockFileStat(true, 2500));
    mockReadFile.mockResolvedValue(content);

    const result = await executeReadOnly(["/workspace/2500chars.txt"], []);

    expect(result.inspectedFiles[0].contentSnippet).toContain("2500");
  });
});

// ── Empty file handling ─────────────────────────────────────────────────────

describe("empty file handling", () => {
  it("reads an empty file with 0 bytes and returns empty content", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 0));
    mockReadFile.mockResolvedValue("");

    const result = await executeReadOnly(["/workspace/empty.txt"], []);

    expect(result.totalFiles).toBe(1);
    expect(result.inspectedFiles[0].contentSnippet).toBe("");
    expect(result.inspectedFiles[0].size).toBe(0);
    // Empty string split gives [""] → lines = 1
    expect(result.inspectedFiles[0].lines).toBe(1);
    expect(result.errors).toHaveLength(0);
  });

  it("reads a file with only newline and returns single newline", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 1));
    mockReadFile.mockResolvedValue("\n");

    const result = await executeReadOnly(["/workspace/newline-only.txt"], []);

    expect(result.totalFiles).toBe(1);
    expect(result.inspectedFiles[0].contentSnippet).toBe("\n");
    // "\n".split("\n") → ["", ""] → lines = 2
    expect(result.inspectedFiles[0].lines).toBe(2);
  });
});

// ── Folder enumeration with mixed extensions ────────────────────────────────

describe("folder enumeration extension filtering", () => {
  it("skips .png files inside enumerated folders", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 100));
    mockReaddir.mockResolvedValue([
      { name: "photo.png", isDirectory: () => false, isFile: () => true },
      { name: "icon.jpg", isDirectory: () => false, isFile: () => true },
      { name: "readme.md", isDirectory: () => false, isFile: () => true },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/assets"]);

    // Only readme.md should be inspected
    expect(result.inspectedFiles).toHaveLength(1);
    expect(result.inspectedFiles[0].extension).toBe(".md");
  });

  it("skips .pdf and .exe files inside enumerated folders", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 200));
    mockReaddir.mockResolvedValue([
      { name: "doc.pdf", isDirectory: () => false, isFile: () => true },
      { name: "installer.exe", isDirectory: () => false, isFile: () => true },
      { name: "data.json", isDirectory: () => false, isFile: () => true },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/mixed"]);

    expect(result.inspectedFiles).toHaveLength(1);
    expect(result.inspectedFiles[0].extension).toBe(".json");
  });

  it("skips non-allowed extensions (.env, .gitignore) during folder enumeration", async () => {
    mockStat.mockResolvedValue(mockFileStat(false, 4096));
    mockReadFile.mockResolvedValue("API_KEY=test\n");
    mockReaddir.mockResolvedValue([
      { name: ".env", isDirectory: () => false, isFile: () => true },
      { name: ".gitignore", isDirectory: () => false, isFile: () => true },
      { name: "app.ts", isDirectory: () => false, isFile: () => true },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/project"]);

    // .env and .gitignore are NOT in ALLOWED_EXTENSIONS — only .ts should be included
    const extensions = result.inspectedFiles.map((f) => f.extension);
    expect(extensions).not.toContain(".env");
    expect(extensions).not.toContain(".gitignore");
    expect(extensions).toContain(".ts");
    expect(result.inspectedFiles).toHaveLength(1);
  });
});

// ── Hidden directory skipping ──────────────────────────────────────────────

describe("hidden directory recursion skipping", () => {
  it("skips .config hidden directory during folder enumeration", async () => {
    // First stat for the root folder
    mockStat.mockResolvedValue(mockFileStat(true, 100));
    // readdir returns a hidden directory
    mockReaddir.mockResolvedValue([
      { name: ".config", isDirectory: () => true, isFile: () => false },
      { name: "main.ts", isDirectory: () => false, isFile: () => true },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/project"]);

    expect(result.inspectedFiles).toHaveLength(1);
    expect(result.inspectedFiles[0].extension).toBe(".ts");
    expect(result.inspectedFiles[0].filePath).toContain("main.ts");
    // .config should not be recursed
    expect(mockReaddir).toHaveBeenCalledTimes(1);
  });

  it("skips .git hidden directory during folder enumeration", async () => {
    // stat: first call = root folder (succeeds), second call = src file (succeeds)
    mockStat
      .mockResolvedValueOnce(mockFileStat(false, 4096)) // root folder stat
      .mockResolvedValueOnce(mockFileStat(true, 100));   // src file stat
    mockReadFile.mockResolvedValue("export const x = 1;\n");
    mockReaddir.mockResolvedValue([
      { name: ".git", isDirectory: () => true, isFile: () => false },
      { name: "src.ts", isDirectory: () => false, isFile: () => true },
    ] as any);

    const result = await executeReadOnly([], ["/workspace/repo"]);

    expect(result.inspectedFiles).toHaveLength(1);
    expect(result.inspectedFiles[0].extension).toBe(".ts");
  });
});

// ── Duplicate file path deduplication ───────────────────────────────────────

describe("duplicate file path deduplication", () => {
  it("skips duplicate files when explicit file overlaps with folder content", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 30));
    mockReadFile.mockResolvedValue("data");
    mockReaddir.mockResolvedValue([
      { name: "data.txt", isDirectory: () => false, isFile: () => true },
    ] as any);

    // Explicit file + folder containing same file
    const result = await executeReadOnly(
      ["/workspace/folder/data.txt"],
      ["/workspace/folder"],
    );

    // data.txt should only appear once in inspectedFiles
    const dataFiles = result.inspectedFiles.filter(
      (f) => f.extension === ".txt",
    );
    expect(dataFiles).toHaveLength(1);
  });
});

// ── Error recovery: multiple issues in one request ─────────────────────────

describe("multiple error recovery", () => {
  it("collects multiple errors and continues processing", async () => {
    mockStat
      .mockRejectedValueOnce(new Error("ENOENT: missing"))
      .mockResolvedValueOnce(mockFileStat(true, 30))
      .mockRejectedValueOnce(new Error("EACCES: denied"));

    mockReadFile.mockResolvedValue("ok");

    const result = await executeReadOnly(
      [
        "/workspace/missing.ts",
        "/workspace/ok.ts",
        "/workspace/denied.ts",
      ],
      [],
    );

    expect(result.totalFiles).toBe(1);
    expect(result.errors).toHaveLength(2);
    expect(result.inspectedFiles[0].filePath).toContain("ok.ts");
  });
});

// ── Summary edge cases ─────────────────────────────────────────────────────

describe("summary edge cases", () => {
  it("summary correctly reports zero files with zero bytes", async () => {
    const result = await executeReadOnly([], []);

    expect(result.summary).toContain("0");
    expect(result.summary).toContain("0.0 KB");
  });

  it("summary correctly reports across multiple file types", async () => {
    mockStat.mockResolvedValue(mockFileStat(true, 100));
    mockReadFile.mockResolvedValue("content");

    const result = await executeReadOnly(
      ["/workspace/a.ts", "/workspace/b.md", "/workspace/c.json"],
      [],
    );

    expect(result.summary).toContain("3 个文件");
    expect(result.summary).toContain(".ts");
    expect(result.summary).toContain(".md");
    expect(result.summary).toContain(".json");
  });
});