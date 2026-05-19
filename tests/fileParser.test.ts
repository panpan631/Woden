/**
 * Tests for main/services/fileParser.ts — text extraction from local files
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  parseFile,
  parseFiles,
  isFileSupported,
  setFileSystemAdapter,
  resetFileSystemAdapter,
  MAX_TEXT_CHARS,
  type FileSystemAdapter,
} from "../main/services/fileParser";

// ── Mocks ─────────────────────────────────────────────────────────────────────

function createMockAdapter(
  overrides: Partial<FileSystemAdapter> = {}
): FileSystemAdapter {
  return {
    readFile: async () => Buffer.from(""),
    statSync: () => ({ size: 100 }),
    ...overrides,
  };
}

beforeEach(() => {
  resetFileSystemAdapter();
});

// ── isFileSupported ───────────────────────────────────────────────────────────

describe("isFileSupported()", () => {
  it("returns true for .txt", () => {
    expect(isFileSupported("/path/file.txt")).toBe(true);
  });

  it("returns true for .md", () => {
    expect(isFileSupported("/path/file.md")).toBe(true);
  });

  it("returns true for .json", () => {
    expect(isFileSupported("/path/file.json")).toBe(true);
  });

  it("returns true for .csv", () => {
    expect(isFileSupported("/path/file.csv")).toBe(true);
  });

  it("returns true for .xlsx", () => {
    expect(isFileSupported("/path/file.xlsx")).toBe(true);
  });

  it("returns true for .pdf", () => {
    expect(isFileSupported("/path/file.pdf")).toBe(true);
  });

  it("returns true for .docx", () => {
    expect(isFileSupported("/path/file.docx")).toBe(true);
  });

  it("returns false for unsupported extensions", () => {
    expect(isFileSupported("/path/file.exe")).toBe(false);
    expect(isFileSupported("/path/file.zip")).toBe(false);
    expect(isFileSupported("/path/file.png")).toBe(false);
  });

  it("is case-insensitive", () => {
    expect(isFileSupported("/path/file.TXT")).toBe(true);
    expect(isFileSupported("/path/file.PDF")).toBe(true);
  });
});

// ── parseFile ─────────────────────────────────────────────────────────────────

describe("parseFile()", () => {
  it("parses .txt files", async () => {
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => Buffer.from("Hello World\nLine 2"),
    }));

    const result = await parseFile("/path/test.txt");
    expect(result.success).toBe(true);
    expect(result.type).toBe("text");
    expect(result.content).toContain("Hello World");
    expect(result.name).toBe("test.txt");
  });

  it("parses .md files", async () => {
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => Buffer.from("# Title\n\nContent"),
    }));

    const result = await parseFile("/path/test.md");
    expect(result.success).toBe(true);
    expect(result.type).toBe("text");
    expect(result.content).toContain("# Title");
  });

  it("parses .json files with pretty-print", async () => {
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => Buffer.from('{"key":"value","num":42}'),
    }));

    const result = await parseFile("/path/test.json");
    expect(result.success).toBe(true);
    expect(result.type).toBe("data");
    expect(result.content).toContain('"key"');
    expect(result.content).toContain("value");
    expect(result.content).toContain("42");
  });

  it("returns unsupported for unknown extensions", async () => {
    const result = await parseFile("/path/test.exe");
    expect(result.success).toBe(false);
    expect(result.type).toBe("unsupported");
    expect(result.error).toContain("不支持");
  });

  it("returns error when file is too large", async () => {
    setFileSystemAdapter(createMockAdapter({
      statSync: () => ({ size: 11 * 1024 * 1024 }), // 11 MB > 10 MB
    }));

    const result = await parseFile("/path/huge.txt");
    expect(result.success).toBe(false);
    expect(result.error).toContain("过大");
  });

  it("truncates content over MAX_TEXT_CHARS", async () => {
    const longContent = "A".repeat(MAX_TEXT_CHARS + 1000);
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => Buffer.from(longContent),
    }));

    const result = await parseFile("/path/long.txt");
    expect(result.success).toBe(true);
    expect(result.content!.length).toBeLessThan(longContent.length);
    expect(result.content).toContain("截断");
  });

  it("handles file read errors gracefully", async () => {
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => { throw new Error("Permission denied"); },
    }));

    const result = await parseFile("/path/protected.txt");
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});

// ── parseFiles ────────────────────────────────────────────────────────────────

describe("parseFiles()", () => {
  it("parses multiple files in parallel", async () => {
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => Buffer.from("Content"),
    }));

    const results = await parseFiles(["/path/a.txt", "/path/b.txt", "/path/c.txt"]);
    expect(results).toHaveLength(3);
    expect(results.every((r) => r.success)).toBe(true);
  });

  it("handles mixed success/failure", async () => {
    const statMock = vi.fn()
      .mockReturnValueOnce({ size: 100 })
      .mockReturnValueOnce({ size: 11 * 1024 * 1024 })
      .mockReturnValueOnce({ size: 100 });

    const readMock = vi.fn()
      .mockResolvedValueOnce(Buffer.from("OK"))
      .mockResolvedValueOnce(Buffer.from("Also OK"));

    setFileSystemAdapter({
      readFile: readMock,
      statSync: statMock,
    });

    const results = await parseFiles(["/path/a.txt", "/path/big.xlsx", "/path/c.txt"]);
    expect(results).toHaveLength(3);
    expect(results[0].success).toBe(true);
    expect(results[1].success).toBe(false);
    expect(results[2].success).toBe(true);
  });
});

// ── CSV parsing ───────────────────────────────────────────────────────────────

describe("CSV parsing", () => {
  it("formats CSV as readable text", async () => {
    const csvContent = "name,age,city\nAlice,30,NYC\nBob,25,SF";
    setFileSystemAdapter(createMockAdapter({
      readFile: async () => Buffer.from(csvContent),
    }));

    const result = await parseFile("/path/data.csv");
    expect(result.success).toBe(true);
    expect(result.content).toContain("表头");
    expect(result.content).toContain("Alice");
    expect(result.content).toContain("Bob");
  });
});
