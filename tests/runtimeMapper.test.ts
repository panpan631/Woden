/**
 * Runtime Mapper v0 — Test Suite
 *
 * Tests for deterministic protocol compilation:
 * - Normalized SafeTaskSpec → RuntimePlan mapping
 * - Rejection cases
 * - Determinism and immutability
 * - Repair defaults (v0: abort-only)
 * - Plan identity (planId, normalizedSpecHash)
 * - Promoted execution-relevant fields
 * - Byte-for-byte reproducibility
 * - No timestamp fields
 */

import { describe, it, expect } from "vitest";
import {
  type SafeTaskSpec,
  createSafeTaskSpec,
} from "../shared/safeTaskSpec";
import { mapSafeTaskSpecToRuntimePlan } from "../shared/runtimeMapper";
import {
  RUNTIME_MAPPER_VERSION,
  hashSpecContent,
} from "../shared/runtimeMapperDefaults";
import type { RuntimeCheckpoint, RuntimePlan } from "../shared/runtimePlan";
import { deepFreeze } from "../shared/runtimePlan";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Factory for creating standard test specs (read-only).
 */
function readOnlySpec(overrides?: Partial<SafeTaskSpec>): SafeTaskSpec {
  return {
    ...createSafeTaskSpec({
      id: "test-readonly-1",
      userGoal: "Read a file",
      riskType: "read_only",
      category: "file",
    }),
    ...overrides,
  };
}

/**
 * Factory for creating overwrite specs.
 */
function overwriteSpec(
  allowOverwrite = true,
  requiresConfirmation = true
): SafeTaskSpec {
  return {
    ...createSafeTaskSpec({
      id: "test-overwrite-1",
      userGoal: "Overwrite a file",
      riskType: "overwrite_modify",
      category: "document",
      outputMode: "modify_existing",
      targetPath: "/tmp/test.txt",
    }),
    outputPolicy: {
      mode: "modify_existing" as const,
      targetPath: "/tmp/test.txt",
      allowOverwrite,
    },
    requiresConfirmation,
  };
}

/**
 * Factory for creating delete specs.
 */
function deleteSpec(executionMode: string = "confirm_before_execute"): SafeTaskSpec {
  return {
    ...createSafeTaskSpec({
      id: "test-delete-1",
      userGoal: "Delete a file",
      riskType: "delete",
      category: "file",
    }),
    executionMode: executionMode as SafeTaskSpec["executionMode"],
  };
}

/**
 * Factory for creating dependency install specs.
 */
function dependencyInstallSpec(
  executionMode: string = "confirm_before_execute"
): SafeTaskSpec {
  return {
    ...createSafeTaskSpec({
      id: "test-dep-install-1",
      userGoal: "Install a dependency",
      riskType: "dependency_install",
      category: "script",
    }),
    executionMode: executionMode as SafeTaskSpec["executionMode"],
  };
}

/**
 * Serialize a plan to a deterministic JSON string for byte-for-byte comparison.
 * Sorts all keys for canonical representation.
 */
function serializePlan(plan: RuntimePlan): string {
  return JSON.stringify(plan, Object.keys(plan).sort(), 0);
}

// ── Deterministic Mapping ────────────────────────────────────────────────────

describe("Runtime Mapper — Deterministic Mapping", () => {
  it("should compile a valid read_only spec into a RuntimePlan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const plan = result.plan;
    expect(plan.specId).toBe(spec.id);
    expect(plan.userGoal).toBe(spec.userGoal);
    expect(plan.category).toBe(spec.category);
    expect(plan.riskType).toBe(spec.riskType);
    expect(plan.executionMode).toBe(spec.executionMode);
    expect(plan.outputMode).toBe(spec.outputPolicy.mode);
  });

  it("should generate minimal checkpoints for read_only risk", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const plan = result.plan;
    expect(plan.checkpoints.length).toBe(1);
    expect(plan.checkpoints[0].type).toBe("before_execution");
    expect(plan.checkpoints[0].required).toBe(true);
    expect(plan.checkpoints[0].requiresApproval).toBe(true);
  });

  it("should generate before_write checkpoint for new_output risk", () => {
    const spec = readOnlySpec({ riskType: "new_output" as const });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const plan = result.plan;
    const types = plan.checkpoints.map((c) => c.type);
    expect(types).toContain("before_execution");
    expect(types).toContain("before_write");
  });

  it("should generate before_write checkpoint for rename_move risk", () => {
    const spec = readOnlySpec({ riskType: "rename_move" as const });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const plan = result.plan;
    const types = plan.checkpoints.map((c) => c.type);
    expect(types).toContain("before_write");
  });

  it("should generate before_delete checkpoint for delete risk", () => {
    const spec = deleteSpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const plan = result.plan;
    const types = plan.checkpoints.map((c) => c.type);
    expect(types).toContain("before_delete");
  });

  it("should generate before_install checkpoint for dependency_install risk", () => {
    const spec = dependencyInstallSpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const plan = result.plan;
    const types = plan.checkpoints.map((c) => c.type);
    expect(types).toContain("before_install");
  });
});

// ── Promoted Execution-Relevant Fields ───────────────────────────────────────

describe("Runtime Mapper — Promoted Execution Fields", () => {
  it("should include category in the plan", () => {
    const spec = readOnlySpec({ category: "document" });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.category).toBe("document");
  });

  it("should include riskType in the plan", () => {
    const spec = readOnlySpec({ riskType: "new_output" });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.riskType).toBe("new_output");
  });

  it("should promote input files from spec", () => {
    const spec = readOnlySpec({
      inputScope: {
        files: ["/path/to/file1.ts", "/path/to/file2.ts"],
        folders: [],
      },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.inputFiles).toEqual(["/path/to/file1.ts", "/path/to/file2.ts"]);
  });

  it("should promote input folders from spec", () => {
    const spec = readOnlySpec({
      inputScope: {
        files: [],
        folders: ["/path/to/folder"],
      },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.inputFolders).toEqual(["/path/to/folder"]);
  });

  it("should promote inline text if present", () => {
    const spec = readOnlySpec({
      inputScope: {
        files: [],
        folders: [],
        text: "some inline content",
      },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.inputText).toBe("some inline content");
  });

  it("should omit inputText if no text in spec", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.inputText).toBeUndefined();
  });
});

// ── Deterministic Plan Identity (planId / normalizedSpecHash) ────────────────

describe("Runtime Mapper — Deterministic Plan Identity", () => {
  it("should produce a deterministic planId for identical inputs", () => {
    const spec = readOnlySpec();

    const result1 = mapSafeTaskSpecToRuntimePlan(spec);
    const result2 = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (!result1.ok || !result2.ok) return;

    expect(result1.plan.planId).toBe(result2.plan.planId);
  });

  it("should produce a deterministic normalizedSpecHash for identical inputs", () => {
    const spec = readOnlySpec();

    const result1 = mapSafeTaskSpecToRuntimePlan(spec);
    const result2 = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (!result1.ok || !result2.ok) return;

    expect(result1.plan.normalizedSpecHash).toBe(result2.plan.normalizedSpecHash);
  });

  it("should produce different planId for different inputs", () => {
    const spec1 = readOnlySpec({ id: "task-1", userGoal: "Read file A" });
    const spec2 = readOnlySpec({ id: "task-2", userGoal: "Read file B" });

    const result1 = mapSafeTaskSpecToRuntimePlan(spec1);
    const result2 = mapSafeTaskSpecToRuntimePlan(spec2);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (!result1.ok || !result2.ok) return;

    expect(result1.plan.planId).not.toBe(result2.plan.planId);
  });

  it("should include mapper version in planId format", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.planId).toContain(`@${RUNTIME_MAPPER_VERSION}`);
  });

  it("planId should be derived from spec content only, not from timestamps", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // planId should be a hex hash + @version
    expect(result.plan.planId).toMatch(/^[0-9a-f]{8}@/);
  });

  it("normalizedSpecHash should be a hex string", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.normalizedSpecHash).toMatch(/^[0-9a-f]{8}$/);
  });

  it("identical input producing same planId across repeated calls", () => {
    const spec = readOnlySpec({ userGoal: "Completely stable goal" });

    const planIds = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const result = mapSafeTaskSpecToRuntimePlan(spec);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      planIds.add(result.plan.planId);
    }

    expect(planIds.size).toBe(1);
  });
});

// ── Byte-for-Byte Reproducibility ────────────────────────────────────────────

describe("Runtime Mapper — Byte-for-Byte Reproducibility", () => {
  it("should produce identical serialized plans for identical inputs", () => {
    const spec = readOnlySpec();

    const result1 = mapSafeTaskSpecToRuntimePlan(spec);
    const result2 = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (!result1.ok || !result2.ok) return;

    const serialized1 = serializePlan(result1.plan);
    const serialized2 = serializePlan(result2.plan);

    expect(serialized1).toBe(serialized2);
  });

  it("should produce identical serialized plans for overwrite specs", () => {
    const spec = overwriteSpec(true, true);

    const result1 = mapSafeTaskSpecToRuntimePlan(spec);
    const result2 = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (!result1.ok || !result2.ok) return;

    const serialized1 = serializePlan(result1.plan);
    const serialized2 = serializePlan(result2.plan);

    expect(serialized1).toBe(serialized2);
  });

  it("should produce different serialized plans for different inputs", () => {
    const spec1 = readOnlySpec({ id: "task-1" });
    const spec2 = readOnlySpec({ id: "task-2" });

    const result1 = mapSafeTaskSpecToRuntimePlan(spec1);
    const result2 = mapSafeTaskSpecToRuntimePlan(spec2);

    expect(result1.ok).toBe(true);
    expect(result2.ok).toBe(true);
    if (!result1.ok || !result2.ok) return;

    const serialized1 = serializePlan(result1.plan);
    const serialized2 = serializePlan(result2.plan);

    expect(serialized1).not.toBe(serialized2);
  });
});

// ── No Timestamp Fields ─────────────────────────────────────────────────────

describe("Runtime Mapper — No Timestamp Fields", () => {
  it("should not contain any mappedAt field in the plan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    expect(serialized).not.toContain("mappedAt");
  });

  it("should not contain any timestamp-like field names", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const planKeys = JSON.stringify(Object.keys(result.plan));
    const timestampPatterns = ["timestamp", "createdAt", "updatedAt", "mappedAt", "date"];
    for (const pattern of timestampPatterns) {
      expect(planKeys).not.toContain(pattern);
    }
  });

  it("should not contain ISO date strings in any values", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    // ISO-8601 pattern: YYYY-MM-DDTHH:mm:ss
    const isoRegex = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
    expect(serialized).not.toMatch(isoRegex);
  });
});

// ── Rejection Cases ──────────────────────────────────────────────────────────

describe("Runtime Mapper — Rejection Cases", () => {
  it("should reject spec with missingInfo items", () => {
    const spec = readOnlySpec({ missingInfo: ["target file path"] });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "MISSING_INFO")).toBe(true);
  });

  it("should reject spec with unknown risk type", () => {
    const spec = readOnlySpec({ riskType: "unknown" as const });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "UNKNOWN_RISK")).toBe(true);
  });

  it("should reject spec with unknown category", () => {
    const spec = readOnlySpec({ category: "unknown" as const });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "UNKNOWN_CATEGORY")).toBe(true);
  });

  it("should reject overwrite_modify with allowOverwrite false", () => {
    const spec = overwriteSpec(false, true);
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "INVALID_OVERWRITE")).toBe(true);
  });

  it("should reject overwrite_modify with requiresConfirmation false", () => {
    const spec = overwriteSpec(true, false);
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "INVALID_OVERWRITE")).toBe(true);
  });

  it("should reject output mode requiring targetPath when missing", () => {
    const spec = readOnlySpec({
      riskType: "new_output" as const,
      outputPolicy: {
        mode: "new_file" as const,
        targetPath: "",
        allowOverwrite: false,
      },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "MISSING_TARGET_PATH")).toBe(true);
  });

  it("should reject delete risk with preview_only execution mode", () => {
    const spec = deleteSpec("preview_only");
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "UNSAFE_COMBINATION")).toBe(true);
  });

  it("should reject dependency_install with preview_only execution mode", () => {
    const spec = dependencyInstallSpec("preview_only");
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "UNSAFE_COMBINATION")).toBe(true);
  });

  it("should reject overwrite_modify with none output mode", () => {
    const spec = overwriteSpec(true, true);
    spec.outputPolicy.mode = "none" as const;
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.code === "UNSAFE_COMBINATION")).toBe(true);
  });

  it("should collect multiple rejection errors", () => {
    const spec = readOnlySpec({
      missingInfo: ["target path"],
      riskType: "unknown" as const,
      category: "unknown" as const,
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
    expect(result.errors.some((e) => e.code === "MISSING_INFO")).toBe(true);
    expect(result.errors.some((e) => e.code === "UNKNOWN_RISK")).toBe(true);
    expect(result.errors.some((e) => e.code === "UNKNOWN_CATEGORY")).toBe(true);
  });
});

// ── Overwrite Rules ──────────────────────────────────────────────────────────

describe("Runtime Mapper — Overwrite Rules", () => {
  it("should set permissions.allowOverwrite from spec's outputPolicy", () => {
    const spec = overwriteSpec(true, true);
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.permissions.allowOverwrite).toBe(true);
  });

  it("should include overwrite_modify in permission boundary", () => {
    const spec = overwriteSpec(true, true);
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.permissions.requiresConfirmation).toBe(true);
    expect(result.plan.permissions.requiresPreview).toBe(true);
  });
});

// ── Repair Defaults (v0: abort-only) ─────────────────────────────────────────

describe("Runtime Mapper — Repair Defaults (v0)", () => {
  it("should set repairPolicy strategy to abort for all execution modes", () => {
    const modes: SafeTaskSpec["executionMode"][] = [
      "confirm_before_execute",
      "dry_run_first",
      "preview_only",
    ];

    for (const mode of modes) {
      const spec = readOnlySpec({ executionMode: mode });
      const result = mapSafeTaskSpecToRuntimePlan(spec);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.plan.repairPolicy.strategy).toBe("abort");
    }
  });

  it("should not contain maxRetries or rollbackSupported in repairPolicy", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const repairKeys = Object.keys(result.plan.repairPolicy);
    expect(repairKeys).not.toContain("maxRetries");
    expect(repairKeys).not.toContain("rollbackSupported");
  });
});

// ── No Executor-Policy Fields ────────────────────────────────────────────────

describe("Runtime Mapper — No Executor-Policy Fields", () => {
  it("should not contain maxFileSizeBytes in the plan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    expect(serialized).not.toContain("maxFileSizeBytes");
  });

  it("should not contain maxOutputSizeBytes in the plan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    expect(serialized).not.toContain("maxOutputSizeBytes");
  });

  it("should not contain executionTimeoutMs in the plan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    expect(serialized).not.toContain("executionTimeoutMs");
  });

  it("should not contain maxRetries in the plan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    expect(serialized).not.toContain("maxRetries");
  });

  it("should not contain runtimeDefaults at the plan level", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.plan);
    expect(serialized).not.toContain("runtimeDefaults");
  });
});

// ── Deep Immutability ────────────────────────────────────────────────────────

describe("Runtime Mapper — Deep Immutability", () => {
  it("should deep freeze the RuntimePlan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.isFrozen(result.plan)).toBe(true);
  });

  it("should deep freeze nested checkpoints array", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.isFrozen(result.plan.checkpoints)).toBe(true);
    expect(Object.isFrozen(result.plan.checkpoints[0])).toBe(true);
  });

  it("should deep freeze nested permissions object", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.isFrozen(result.plan.permissions)).toBe(true);
  });

  it("should deep freeze nested repairPolicy object", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.isFrozen(result.plan.repairPolicy)).toBe(true);
  });

  it("should deep freeze inputFiles and inputFolders arrays", () => {
    const spec = readOnlySpec({
      inputScope: {
        files: ["/path/a.ts", "/path/b.ts"],
        folders: ["/path/folder"],
      },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.isFrozen(result.plan.inputFiles)).toBe(true);
    expect(Object.isFrozen(result.plan.inputFolders)).toBe(true);
  });

  it("should prevent mutation of nested arrays via push", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(() => {
      (result.plan.checkpoints as RuntimeCheckpoint[]).push({
        id: "injected",
        type: "before_execution",
        required: false,
        requiresApproval: false,
      });
    }).toThrow();

    expect(result.plan.checkpoints.length).toBe(1);
  });

  it("should prevent mutation of inputFiles", () => {
    const spec = readOnlySpec({
      inputScope: { files: ["/path/a.ts"], folders: [] },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(() => {
      (result.plan.inputFiles as string[]).push("/path/b.ts");
    }).toThrow();
  });
});

// ── No Mutation (Source Spec Unchanged) ──────────────────────────────────────

describe("Runtime Mapper — No Mutation of Source Spec", () => {
  it("should not modify the input spec", () => {
    const original = readOnlySpec();
    const spec = readOnlySpec();
    const originalJson = JSON.stringify(original);

    mapSafeTaskSpecToRuntimePlan(spec);

    expect(JSON.stringify(spec)).toBe(originalJson);
  });
});

// ── Mapper Version ───────────────────────────────────────────────────────────

describe("Runtime Mapper — Mapper Version", () => {
  it("should include mapperVersion in the plan", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.mapperVersion).toBe(RUNTIME_MAPPER_VERSION);
  });
});

// ── Explicit Checkpoint Generation ──────────────────────────────────────────

describe("Runtime Mapper — Explicit Checkpoint Generation", () => {
  it("should generate a before_execution checkpoint for all risk types", () => {
    const riskTypes: SafeTaskSpec["riskType"][] = [
      "read_only",
      "new_output",
      "rename_move",
      "overwrite_modify",
      "delete",
      "dependency_install",
    ];

    for (const riskType of riskTypes) {
      let spec: SafeTaskSpec;
      if (riskType === "delete") {
        spec = deleteSpec();
      } else if (riskType === "dependency_install") {
        spec = dependencyInstallSpec();
      } else if (riskType === "overwrite_modify") {
        spec = overwriteSpec(true, true);
      } else {
        spec = readOnlySpec({ riskType });
      }

      const result = mapSafeTaskSpecToRuntimePlan(spec);
      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(
          result.plan.checkpoints.some((c) => c.type === "before_execution")
        ).toBe(true);
      }
    }
  });

  it("should always require approval for checkpoints", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    for (const cp of result.plan.checkpoints) {
      expect(cp.requiresApproval).toBe(true);
    }
  });

  it("should always mark checkpoints as required", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    for (const cp of result.plan.checkpoints) {
      expect(cp.required).toBe(true);
    }
  });

  it("deterministic checkpoint generation across multiple calls", () => {
    const spec = readOnlySpec({ riskType: "delete" });

    const checkpointsJson1 = JSON.stringify(
      mapSafeTaskSpecToRuntimePlan(spec)
    );
    const checkpointsJson2 = JSON.stringify(
      mapSafeTaskSpecToRuntimePlan(spec)
    );

    expect(checkpointsJson1).toBe(checkpointsJson2);
  });
});

// ── Target Path Handling ─────────────────────────────────────────────────────

describe("Runtime Mapper — Target Path Handling", () => {
  it("should include targetPath when output mode requires it", () => {
    const spec = readOnlySpec({
      riskType: "new_output" as const,
      outputPolicy: {
        mode: "new_file" as const,
        targetPath: "/tmp/output.txt",
        allowOverwrite: false,
      },
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.targetPath).toBe("/tmp/output.txt");
  });

  it("should omit targetPath when output mode is none", () => {
    const spec = readOnlySpec();
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.targetPath).toBeUndefined();
  });
});

// ── Permission Boundary ──────────────────────────────────────────────────────

describe("Runtime Mapper — Permission Boundary", () => {
  it("should populate allowedActions from spec", () => {
    const spec = readOnlySpec({
      allowedActions: ["read_file", "list_directory"],
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.permissions.allowedActions).toEqual([
      "read_file",
      "list_directory",
    ]);
  });

  it("should populate forbiddenActions from spec", () => {
    const spec = readOnlySpec({
      forbiddenActions: ["delete", "overwrite_without_confirmation"],
    });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.permissions.forbiddenActions).toContain("delete");
    expect(result.plan.permissions.forbiddenActions).toContain(
      "overwrite_without_confirmation"
    );
  });
});

// ── Audit ────────────────────────────────────────────────────────────────────

describe("Runtime Mapper — Audit", () => {
  it("should set auditRequired from spec", () => {
    const spec = readOnlySpec({ auditRequired: true });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.auditRequired).toBe(true);
  });

  it("should respect auditRequired = false", () => {
    const spec = readOnlySpec({ auditRequired: false });
    const result = mapSafeTaskSpecToRuntimePlan(spec);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.plan.auditRequired).toBe(false);
  });
});

// ── Input-to-Hash Determinism ────────────────────────────────────────────────

describe("Runtime Mapper — Input-to-Hash Determinism", () => {
  it("hashSpecContent should produce deterministic hashes", () => {
    const obj1 = { a: 1, b: 2 };
    const obj2 = { b: 2, a: 1 }; // different key order

    const hash1 = hashSpecContent(obj1);
    const hash2 = hashSpecContent(obj2);

    // Same content should produce same hash regardless of key order
    expect(hash1).toBe(hash2);
  });

  it("hashSpecContent should produce different hashes for different content", () => {
    const obj1 = { a: 1, b: 2 };
    const obj2 = { a: 1, b: 3 };

    const hash1 = hashSpecContent(obj1);
    const hash2 = hashSpecContent(obj2);

    expect(hash1).not.toBe(hash2);
  });
});

// ── deepFreeze Utility ────────────────────────────────────────────────────────

describe("deepFreeze Utility", () => {
  it("should freeze a simple object", () => {
    const obj = deepFreeze({ a: 1, b: 2 });
    expect(Object.isFrozen(obj)).toBe(true);
  });

  it("should deeply freeze nested objects", () => {
    const obj = deepFreeze({
      a: 1,
      b: { c: 2, d: { e: 3 } },
    });
    expect(Object.isFrozen(obj)).toBe(true);
    expect(Object.isFrozen(obj.b)).toBe(true);
    expect(Object.isFrozen((obj.b as Record<string, unknown>).d)).toBe(true);
  });

  it("should freeze nested arrays", () => {
    const obj = deepFreeze({ items: [1, 2, { x: 3 }] });
    expect(Object.isFrozen(obj)).toBe(true);
    expect(Object.isFrozen(obj.items)).toBe(true);
    expect(Object.isFrozen((obj.items as Record<string, unknown>[])[2])).toBe(true);
  });

  it("should handle null values", () => {
    const obj = deepFreeze({ a: null, b: undefined });
    expect(Object.isFrozen(obj)).toBe(true);
  });
});