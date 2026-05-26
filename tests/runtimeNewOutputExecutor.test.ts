/**
 * runtimeNewOutputExecutor.test.ts — Tests for new_output execution engine.
 *
 * Verifies:
 * 1. Creates output files in workspace boundary
 * 2. Rejects path traversal
 * 3. Rejects overwriting existing files
 * 4. Returns structured NewOutputExecutionResult
 * 5. Handles empty output list gracefully
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fs/promises before importing executor
const { mockWriteFile, mockMkdir, mockAccess } = vi.hoisted(() => ({
  mockWriteFile: vi.fn(),
  mockMkdir: vi.fn(),
  mockAccess: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
  default: {
    writeFile: mockWriteFile,
    mkdir: mockMkdir,
    access: mockAccess,
  },
  writeFile: mockWriteFile,
  mkdir: mockMkdir,
  access: mockAccess,
}));

vi.mock("node:path", () => ({
  default: {
    resolve: (...args: string[]) => args.join("/").replace(/\\/g, "/"),
    dirname: (p: string) => p.substring(0, p.lastIndexOf("/")),
    join: (...args: string[]) => args.join("/"),
    normalize: (p: string) => p,
    relative: (from: string, to: string) => {
      // Simplified relative path check
      if (to.startsWith(from)) {
        return to.substring(from.length + 1);
      }
      return "../outside";
    },
  },
  resolve: (...args: string[]) => args.join("/").replace(/\\/g, "/"),
  dirname: (p: string) => p.substring(0, p.lastIndexOf("/")),
  join: (...args: string[]) => args.join("/"),
  normalize: (p: string) => p,
  relative: (from: string, to: string) => {
    if (to.startsWith(from)) return to.substring(from.length + 1);
    return "../outside";
  },
}));

import { executeNewOutput } from "../main/services/runtimeNewOutputExecutor";

beforeEach(() => {
  vi.clearAllMocks();
  mockAccess.mockRejectedValue(new Error("ENOENT")); // file doesn't exist
  mockMkdir.mockResolvedValue(undefined);
  mockWriteFile.mockResolvedValue(undefined);
});

// ── Successful new output creation ──────────────────────────────────────────

describe("successful output creation", () => {
  it("creates a single output file", async () => {
    const result = await executeNewOutput(
      [{ targetPath: "/workspace/output/result.txt", content: "Hello!" }],
      "/workspace",
    );

    expect(result.totalFiles).toBe(1);
    expect(result.createdFiles).toHaveLength(1);
    expect(result.createdFiles[0].outputPath).toContain("result.txt");
    expect(result.createdFiles[0].bytesWritten).toBe(6);
    expect(result.errors).toHaveLength(0);
  });

  it("creates multiple output files", async () => {
    const result = await executeNewOutput(
      [
        { targetPath: "/workspace/output/a.txt", content: "A" },
        { targetPath: "/workspace/output/b.txt", content: "BB" },
      ],
      "/workspace",
    );

    expect(result.totalFiles).toBe(2);
    expect(result.createdFiles).toHaveLength(2);
  });

  it("returns non-empty summary", async () => {
    const result = await executeNewOutput(
      [{ targetPath: "/workspace/output/file.txt", content: "data" }],
      "/workspace",
    );

    expect(result.summary).toBeTruthy();
    expect(result.summary.length).toBeGreaterThan(0);
  });
});

// ── Path traversal rejection ────────────────────────────────────────────────

describe("path traversal rejection", () => {
  it("rejects path traversal outside workspace", async () => {
    const result = await executeNewOutput(
      [{ targetPath: "/workspace/../etc/passwd", content: "evil" }],
      "/workspace",
    );

    expect(result.totalFiles).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("拒绝");
  });

  it("rejects absolute path outside workspace", async () => {
    const result = await executeNewOutput(
      [{ targetPath: "/etc/passwd", content: "evil" }],
      "/workspace",
    );

    expect(result.totalFiles).toBe(0);
    expect(result.errors[0]).toContain("拒绝");
  });
});

// ── Overwrite protection ────────────────────────────────────────────────────

describe("overwrite protection", () => {
  it("rejects creating file that already exists", async () => {
    mockAccess.mockResolvedValue(undefined); // file exists

    const result = await executeNewOutput(
      [{ targetPath: "/workspace/output/existing.txt", content: "data" }],
      "/workspace",
    );

    expect(result.totalFiles).toBe(0);
    expect(result.errors[0]).toContain("已存在");
  });
});

// ── Error handling ──────────────────────────────────────────────────────────

describe("error handling", () => {
  it("handles write failure gracefully", async () => {
    mockWriteFile.mockRejectedValue(new Error("EACCES: permission denied"));

    const result = await executeNewOutput(
      [{ targetPath: "/workspace/output/file.txt", content: "data" }],
      "/workspace",
    );

    expect(result.totalFiles).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("EACCES");
  });

  it("continues creating remaining files after one failure", async () => {
    mockWriteFile
      .mockRejectedValueOnce(new Error("EACCES")) // first fails
      .mockResolvedValueOnce(undefined); // second succeeds

    const result = await executeNewOutput(
      [
        { targetPath: "/workspace/output/fail.txt", content: "fail" },
        { targetPath: "/workspace/output/ok.txt", content: "ok" },
      ],
      "/workspace",
    );

    expect(result.totalFiles).toBe(1);
    expect(result.createdFiles[0].outputPath).toContain("ok.txt");
    expect(result.errors).toHaveLength(1);
  });
});

// ── Empty input ─────────────────────────────────────────────────────────────

describe("empty input", () => {
  it("handles empty output files array", async () => {
    const result = await executeNewOutput([], "/workspace");

    expect(result.totalFiles).toBe(0);
    expect(result.createdFiles).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
    expect(result.summary).toBeTruthy();
  });
});

// ── Summary structure ───────────────────────────────────────────────────────

describe("summary structure", () => {
  it("summary contains workspace info", async () => {
    const result = await executeNewOutput(
      [{ targetPath: "/workspace/output/test.txt", content: "data" }],
      "/workspace",
    );

    expect(result.summary).toContain("新建输出完成");
    expect(result.summary).toContain("/workspace");
  });
});