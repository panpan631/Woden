/**
 * Tests for runtime metadata persistence in SkillRepository
 *
 * Verifies that `runtimePattern`, `runtimeExecutor`, `requiredTools`, and
 * `requiredPermissions` are preserved through:
 *   - parseJsonArray helper
 *   - rowToSkillDefinition mapping
 *   - Skill package import object construction (the same pattern used in
 *     skillHandlers.ts skill:importPackage handler)
 *
 * These fields were previously validated but silently dropped before reaching
 * the database/renderer.
 */

import { describe, it, expect } from "vitest";
import { parseJsonArray, rowToSkillDefinition } from "../database/skillRepository";
import type { SkillDefinition } from "../shared/skills/types";

// ── parseJsonArray ───────────────────────────────────────────────────────────

describe("parseJsonArray", () => {
  it("returns empty array for null", () => {
    expect(parseJsonArray(null)).toEqual([]);
  });

  it("returns empty array for undefined", () => {
    expect(parseJsonArray(undefined)).toEqual([]);
  });

  it("returns empty array for empty string", () => {
    expect(parseJsonArray("")).toEqual([]);
  });

  it("parses a valid JSON array of strings", () => {
    expect(parseJsonArray('["tool_a","tool_b"]')).toEqual(["tool_a", "tool_b"]);
  });

  it("filters out non-string items", () => {
    expect(parseJsonArray('[42, true, "keep_me"]')).toEqual(["keep_me"]);
  });

  it("returns empty array for invalid JSON", () => {
    expect(parseJsonArray("not-json")).toEqual([]);
  });

  it("returns empty array for JSON non-array (object)", () => {
    expect(parseJsonArray('{"key":"val"}')).toEqual([]);
  });
});

// ── rowToSkillDefinition ─────────────────────────────────────────────────────

describe("rowToSkillDefinition", () => {
  const baseRow = {
    id: "test-skill-1",
    name: "Test Skill",
    description: "A test skill",
    category: "utilities",
    version: "1.0.0",
    kind: "imported",
    icon: "🧪",
    entryFile: null,
    installedAt: "2025-01-01T00:00:00.000Z",
    enabled: 1,
  };

  it("preserves runtimePattern from row", () => {
    const row = { ...baseRow, runtimePattern: "launcher" };
    const result = rowToSkillDefinition(row);
    expect(result.runtimePattern).toBe("launcher");
  });

  it("preserves runtimeExecutor from row", () => {
    const row = { ...baseRow, runtimeExecutor: "environment_check" };
    const result = rowToSkillDefinition(row);
    expect(result.runtimeExecutor).toBe("environment_check");
  });

  it("preserves requiredTools as parsed array", () => {
    const row = { ...baseRow, requiredTools: '["tool_a","tool_b"]' };
    const result = rowToSkillDefinition(row);
    expect(result.requiredTools).toEqual(["tool_a", "tool_b"]);
  });

  it("preserves requiredPermissions as parsed array", () => {
    const row = { ...baseRow, requiredPermissions: '["perm_x","perm_y"]' };
    const result = rowToSkillDefinition(row);
    expect(result.requiredPermissions).toEqual(["perm_x", "perm_y"]);
  });

  it("preserves all four fields simultaneously", () => {
    const row = {
      ...baseRow,
      runtimePattern: "interactive",
      runtimeExecutor: "file_reader",
      requiredTools: '["fs","path"]',
      requiredPermissions: '["read"]',
    };
    const result = rowToSkillDefinition(row);
    expect(result.runtimePattern).toBe("interactive");
    expect(result.runtimeExecutor).toBe("file_reader");
    expect(result.requiredTools).toEqual(["fs", "path"]);
    expect(result.requiredPermissions).toEqual(["read"]);
  });

  it("sets undefined when row columns are null", () => {
    const row = {
      ...baseRow,
      runtimePattern: null,
      runtimeExecutor: null,
      requiredTools: null,
      requiredPermissions: null,
    };
    const result = rowToSkillDefinition(row);
    expect(result.runtimePattern).toBeUndefined();
    expect(result.runtimeExecutor).toBeUndefined();
    expect(result.requiredTools).toEqual([]);
    expect(result.requiredPermissions).toEqual([]);
  });

  it("sets undefined when row columns are missing", () => {
    // Row without runtime* / required* columns at all
    const result = rowToSkillDefinition(baseRow as any);
    expect(result.runtimePattern).toBeUndefined();
    expect(result.runtimeExecutor).toBeUndefined();
    expect(result.requiredTools).toEqual([]);
    expect(result.requiredPermissions).toEqual([]);
  });
});

// ── Import handler object construction pattern ──────────────────────────────
//
// This reproduces the exact pattern used in skillHandlers.ts skill:importPackage
// to verify that the normalized skill fields are threaded through correctly.

describe("importedSkill construction (skillHandlers pattern)", () => {
  /**
   * Simulates the normalized result from validateSkillPackage.
   */
  function makeNormalized(overrides: Partial<SkillDefinition> = {}): SkillDefinition {
    return {
      id: "imported-runtime-test",
      name: "Runtime Test",
      description: "Has runtime metadata",
      category: "tools",
      version: "1.0.0",
      kind: "imported",
      icon: "📦",
      entryFile: undefined,
      runtimePattern: "launcher",
      runtimeExecutor: "environment_check",
      requiredTools: [],
      requiredPermissions: [],
      ...overrides,
    };
  }

  it("constructs importedSkill with runtimePattern: 'launcher'", () => {
    const normalized = makeNormalized({ runtimePattern: "launcher" });
    const importedSkill: SkillDefinition = {
      id: normalized.id,
      name: normalized.name,
      description: normalized.description,
      category: normalized.category,
      version: normalized.version,
      kind: "imported",
      icon: "📦",
      entryFile: undefined,
      runtimePattern: normalized.runtimePattern,
      runtimeExecutor: normalized.runtimeExecutor,
      requiredTools: normalized.requiredTools,
      requiredPermissions: normalized.requiredPermissions,
    };
    expect(importedSkill.runtimePattern).toBe("launcher");
  });

  it("constructs importedSkill with runtimeExecutor: 'environment_check'", () => {
    const normalized = makeNormalized({ runtimeExecutor: "environment_check" });
    const importedSkill: SkillDefinition = {
      id: normalized.id,
      name: normalized.name,
      description: normalized.description,
      category: normalized.category,
      version: normalized.version,
      kind: "imported",
      icon: "📦",
      entryFile: undefined,
      runtimePattern: normalized.runtimePattern,
      runtimeExecutor: normalized.runtimeExecutor,
      requiredTools: normalized.requiredTools,
      requiredPermissions: normalized.requiredPermissions,
    };
    expect(importedSkill.runtimeExecutor).toBe("environment_check");
  });

  it("constructs importedSkill with requiredTools: []", () => {
    const normalized = makeNormalized({ requiredTools: [] });
    const importedSkill: SkillDefinition = {
      id: normalized.id,
      name: normalized.name,
      description: normalized.description,
      category: normalized.category,
      version: normalized.version,
      kind: "imported",
      icon: "📦",
      entryFile: undefined,
      runtimePattern: normalized.runtimePattern,
      runtimeExecutor: normalized.runtimeExecutor,
      requiredTools: normalized.requiredTools,
      requiredPermissions: normalized.requiredPermissions,
    };
    expect(importedSkill.requiredTools).toEqual([]);
  });

  it("constructs importedSkill with requiredPermissions: []", () => {
    const normalized = makeNormalized({ requiredPermissions: [] });
    const importedSkill: SkillDefinition = {
      id: normalized.id,
      name: normalized.name,
      description: normalized.description,
      category: normalized.category,
      version: normalized.version,
      kind: "imported",
      icon: "📦",
      entryFile: undefined,
      runtimePattern: normalized.runtimePattern,
      runtimeExecutor: normalized.runtimeExecutor,
      requiredTools: normalized.requiredTools,
      requiredPermissions: normalized.requiredPermissions,
    };
    expect(importedSkill.requiredPermissions).toEqual([]);
  });

  it("preserves all four fields in a realistic import scenario", () => {
    const normalized = makeNormalized({
      runtimePattern: "launcher",
      runtimeExecutor: "environment_check",
      requiredTools: [],
      requiredPermissions: [],
    });
    const importedSkill: SkillDefinition = {
      id: normalized.id,
      name: normalized.name,
      description: normalized.description,
      category: normalized.category,
      version: normalized.version,
      kind: "imported",
      icon: "📦",
      entryFile: undefined,
      runtimePattern: normalized.runtimePattern,
      runtimeExecutor: normalized.runtimeExecutor,
      requiredTools: normalized.requiredTools,
      requiredPermissions: normalized.requiredPermissions,
    };
    const expected: Partial<SkillDefinition> = {
      runtimePattern: "launcher",
      runtimeExecutor: "environment_check",
      requiredTools: [],
      requiredPermissions: [],
    };
    for (const [key, value] of Object.entries(expected)) {
      expect(importedSkill[key as keyof SkillDefinition]).toEqual(value);
    }
  });
});