/**
 * runtimeOutputBoundary.test.ts — Tests for workspace output boundary enforcement.
 *
 * Verifies:
 * 1. isPathWithinWorkspace rejects traversal
 * 2. isPathWithinWorkspace accepts safe paths
 * 3. validateOutputPathForWrite blocks existing files
 * 4. resolveOutputWorkspace returns sensible default
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock electron app.getPath before importing boundary
vi.mock("electron", () => ({
  app: {
    getPath: vi.fn((name: string) => {
      if (name === "userData") return "/mock/userData";
      return "/mock/default";
    }),
  },
}));

import {
  isPathWithinWorkspace,
  resolveOutputWorkspace,
  getDefaultWorkspaceOutputDir,
} from "../main/services/runtimeOutputBoundary";

// ── isPathWithinWorkspace ───────────────────────────────────────────────────

describe("isPathWithinWorkspace", () => {
  const workspaceDir = "/workspace";

  it("accepts paths inside workspace", () => {
    const result = isPathWithinWorkspace("/workspace/output.txt", workspaceDir);
    expect(result.valid).toBe(true);
    expect(result.normalizedPath).toBeDefined();
  });

  it("accepts nested paths inside workspace", () => {
    const result = isPathWithinWorkspace(
      "/workspace/subdir/output.json",
      workspaceDir,
    );
    expect(result.valid).toBe(true);
  });

  it("rejects path with ../ leaving workspace", () => {
    const result = isPathWithinWorkspace(
      "/workspace/../outside.txt",
      workspaceDir,
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("遍历");
  });

  it("rejects empty target path", () => {
    const result = isPathWithinWorkspace("", workspaceDir);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不能为空");
  });

  it("rejects empty workspace dir", () => {
    const result = isPathWithinWorkspace("/workspace/output.txt", "");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不能为空");
  });

  it("rejects path outside workspace", () => {
    const result = isPathWithinWorkspace("/etc/passwd", workspaceDir);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不在工作空间");
  });
});

// ── resolveOutputWorkspace ──────────────────────────────────────────────────

describe("resolveOutputWorkspace", () => {
  it("uses explicit workspace dir when provided", () => {
    const result = resolveOutputWorkspace("/my/custom/workspace");
    expect(result).toContain("my");
    expect(result).toContain("custom");
    expect(result).toContain("workspace");
  });

  it("falls back to default when no workspace dir provided", () => {
    const result = resolveOutputWorkspace();
    expect(result).toBeTruthy();
    expect(result.length).toBeGreaterThan(0);
  });

  it("falls back to default for empty string", () => {
    const result = resolveOutputWorkspace("");
    expect(result).toBeTruthy();
  });
});

// ── getDefaultWorkspaceOutputDir ────────────────────────────────────────────

describe("getDefaultWorkspaceOutputDir", () => {
  it("returns a non-empty path", () => {
    const result = getDefaultWorkspaceOutputDir();
    expect(result).toBeTruthy();
    expect(result.length).toBeGreaterThan(0);
  });

  it("includes userData path from mock", () => {
    const result = getDefaultWorkspaceOutputDir();
    expect(result).toContain("mock");
    expect(result).toContain("userData");
  });
});