/**
 * RuntimePlan Consumption Boundary v0 — Tests
 *
 * Tests the pure shared assessment function `assessRuntimePlanConsumption`.
 */

import { describe, it, expect } from "vitest";
import {
  assessRuntimePlanConsumption,
  type RuntimePlanConsumptionResult,
  type RuntimePlanConsumptionError,
} from "../shared/runtimePlanConsumption";
import { mapSafeTaskSpecToRuntimePlan } from "../shared/runtimeMapper";
import { createSafeTaskSpec } from "../shared/safeTaskSpec";
import type { RuntimePlan } from "../shared/runtimePlan";

// ── Helpers ──────────────────────────────────────────────────────────────

/**
 * Build a plan that mimics what mapSafeTaskSpecToRuntimePlan returns for a
 * read_only spec with files input. This plan must pass assessment.
 */
function buildValidReadOnlyPlan(): RuntimePlan {
  return {
    planId: "a1b2c3d4@0.0.1",
    normalizedSpecHash: "a1b2c3d4",
    specId: "test-1",
    userGoal: "Read file X",
    category: "file",
    riskType: "read_only",
    inputFiles: ["/path/to/file.txt"],
    inputFolders: [],
    inputText: undefined,
    executionMode: "dry_run_first",
    outputMode: "none",
    targetPath: undefined,
    checkpoints: [
      { id: "checkpoint-before_execution", type: "before_execution", required: true, requiresApproval: true },
    ],
    permissions: {
      allowOverwrite: false,
      allowedActions: [],
      forbiddenActions: [],
      requiresConfirmation: true,
      requiresPreview: true,
    },
    repairPolicy: { strategy: "abort" },
    auditRequired: true,
    mapperVersion: "0.0.1",
  };
}

/**
 * Build a plan that mimics what mapSafeTaskSpecToRuntimePlan returns for a
 * overwrite_modify spec. This plan must pass assessment.
 */
function buildValidOverwritePlan(): RuntimePlan {
  return {
    planId: "e5f6a7b8@0.0.1",
    normalizedSpecHash: "e5f6a7b8",
    specId: "test-2",
    userGoal: "Modify file Y",
    category: "file",
    riskType: "overwrite_modify",
    inputFiles: ["/path/to/file.txt"],
    inputFolders: [],
    inputText: undefined,
    executionMode: "confirm_before_execute",
    outputMode: "modify_existing",
    targetPath: "/path/to/output.txt",
    checkpoints: [
      { id: "checkpoint-before_execution", type: "before_execution", required: true, requiresApproval: true },
      { id: "checkpoint-before_write", type: "before_write", required: true, requiresApproval: true },
    ],
    permissions: {
      allowOverwrite: true,
      allowedActions: ["write"],
      forbiddenActions: ["delete"],
      requiresConfirmation: true,
      requiresPreview: true,
    },
    repairPolicy: { strategy: "abort" },
    auditRequired: true,
    mapperVersion: "0.0.1",
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────

describe("assessRuntimePlanConsumption", () => {
  describe("accepts valid plans", () => {
    it("accepts a valid read_only plan from buildValidReadOnlyPlan", () => {
      const plan = buildValidReadOnlyPlan();
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a valid overwrite_modify plan from buildValidOverwritePlan", () => {
      const plan = buildValidOverwritePlan();
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a RuntimePlan produced by mapSafeTaskSpecToRuntimePlan (read_only)", () => {
      const spec = createSafeTaskSpec({
        id: "test-mapper-1",
        userGoal: "Read a file",
        category: "file",
        riskType: "read_only",
        files: ["/tmp/test.txt"],
      });
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a RuntimePlan produced by mapSafeTaskSpecToRuntimePlan (new_output)", () => {
      const spec = createSafeTaskSpec({
        id: "test-mapper-2",
        userGoal: "Create a new file",
        category: "document",
        riskType: "new_output",
        files: ["/tmp/template.txt"],
        outputMode: "new_file",
        targetPath: "/tmp/result.txt",
      });
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a RuntimePlan produced by mapSafeTaskSpecToRuntimePlan (overwrite_modify)", () => {
      const spec = createSafeTaskSpec({
        id: "test-mapper-overwrite",
        userGoal: "Overwrite and modify a file",
        category: "file",
        riskType: "overwrite_modify",
        files: ["/tmp/input.txt"],
        outputMode: "modify_existing",
        targetPath: "/tmp/output.txt",
      });
      // createSafeTaskSpec sets allowOverwrite=false by default;
      // the mapper requires allowOverwrite=true for overwrite_modify
      spec.outputPolicy.allowOverwrite = true;
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a RuntimePlan produced by mapSafeTaskSpecToRuntimePlan (rename_move)", () => {
      const spec = createSafeTaskSpec({
        id: "test-mapper-rename",
        userGoal: "Rename a file",
        category: "file",
        riskType: "rename_move",
        files: ["/tmp/old.txt"],
        outputMode: "rename_or_move",
        targetPath: "/tmp/new.txt",
      });
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a RuntimePlan produced by mapSafeTaskSpecToRuntimePlan (delete)", () => {
      const spec = createSafeTaskSpec({
        id: "test-mapper-delete",
        userGoal: "Delete a file",
        category: "file",
        riskType: "delete",
        files: ["/tmp/to-delete.txt"],
      });
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a RuntimePlan produced by mapSafeTaskSpecToRuntimePlan (dependency_install)", () => {
      const spec = createSafeTaskSpec({
        id: "test-mapper-dep-install",
        userGoal: "Install a dependency",
        category: "script",
        riskType: "dependency_install",
        text: "npm install lodash",
      });
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });

    it("accepts a plan with inputText instead of files", () => {
      const spec = createSafeTaskSpec({
        id: "test-text",
        userGoal: "Process some text",
        category: "document",
        riskType: "read_only",
        text: "Hello world sample text to process",
      });
      const mapResult = mapSafeTaskSpecToRuntimePlan(spec);
      expect(mapResult.ok).toBe(true);
      if (!mapResult.ok) return;

      const result = assessRuntimePlanConsumption(mapResult.plan);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.decision).toBe("approved");
      }
    });
  });

  describe("does not scan userGoal or inputText for heuristic content markers", () => {
    it("allows userGoal containing 'script'", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).userGoal = "Write a script to process data";
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
    });

    it("allows userGoal containing 'command'", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).userGoal = "Run a command to generate report";
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
    });

    it("allows userGoal containing 'prompt'", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).userGoal = "Create a prompt for the user";
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
    });

    it("allows inputText containing 'script'", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).inputText = "This is a test script for demonstration";
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
    });

    it("allows inputText containing 'prompt'", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).inputText = "Command prompt instructions for the task";
      const result = assessRuntimePlanConsumption(plan);
      expect(result.ok).toBe(true);
    });
  });

  describe("rejects missing deterministic identity", () => {
    it("rejects missing planId", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).planId = "";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("MISSING_PLAN_ID");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects missing normalizedSpecHash", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).normalizedSpecHash = "";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("MISSING_NORMALIZED_SPEC_HASH");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects missing mapperVersion", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).mapperVersion = "";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("MISSING_MAPPER_VERSION");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects timestamp-like fields", () => {
    it("rejects createdAt in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).createdAt = "2026-05-25T00:00:00Z";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
        const err = result.errors.find((e) => e.code === "FORBIDDEN_RUNTIME_PAYLOAD")!;
        expect(err.path).toContain("createdAt");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects mappedAt in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).mappedAt = "2026-05-25T00:00:00Z";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects script/command/prompt fields", () => {
    it("rejects script in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).script = "rm -rf /";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects commands in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).commands = ["echo hello"];
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects promptText in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).promptText = "Do something dangerous";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects aiReasoning in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).aiReasoning = "I think I should delete everything";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects execution result fields", () => {
    it("rejects executionResult in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).executionResult = { success: true };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects stdout in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).stdout = "some output";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects IPC/UI fields", () => {
    it("rejects ipcPayload in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).ipcPayload = { channel: "run" };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects uiState in plan", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).uiState = { visible: true };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_RUNTIME_PAYLOAD");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects repair policy issues", () => {
    it("rejects retry policy (maxRetries)", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).repairPolicy = { strategy: "retry", maxRetries: 3 };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("INVALID_REPAIR_STRATEGY");
        expect(codes).toContain("FORBIDDEN_REPAIR_FIELD");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects rollbackSupported in repair policy", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).repairPolicy = { strategy: "abort", rollbackSupported: true };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("FORBIDDEN_REPAIR_FIELD");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects missing consumability fields", () => {
    it("rejects unknown category", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).category = "unknown";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("UNKNOWN_CATEGORY");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects unknown riskType", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).riskType = "unknown";
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("UNKNOWN_RISK_TYPE");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects missing input scope (no files, folders, or text)", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).inputFiles = [];
      (plan as any).inputFolders = [];
      (plan as any).inputText = undefined;
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("NO_INPUT_SOURCE");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("rejects unsafe execution gates", () => {
    it("rejects non-read_only plan without confirmation", () => {
      const plan = buildValidOverwritePlan();
      (plan as any).permissions = {
        ...(plan as any).permissions,
        requiresConfirmation: false,
      };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("CONFIRMATION_REQUIRED");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects non-read_only plan without preview", () => {
      const plan = buildValidOverwritePlan();
      (plan as any).permissions = {
        ...(plan as any).permissions,
        requiresPreview: false,
      };
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("PREVIEW_REQUIRED");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects plan with auditRequired false", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).auditRequired = false;
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("AUDIT_REQUIRED");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects plan with networkAccess true", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).networkAccess = true;
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("NETWORK_ACCESS_FORBIDDEN");
      } else {
        expect.fail("Expected rejection");
      }
    });

    it("rejects plan with backgroundExecution true", () => {
      const plan = buildValidReadOnlyPlan();
      (plan as any).backgroundExecution = true;
      const result = assessRuntimePlanConsumption(plan);
      if (!result.ok) {
        const codes = result.errors.map((e) => e.code);
        expect(codes).toContain("BACKGROUND_EXECUTION_FORBIDDEN");
      } else {
        expect.fail("Expected rejection");
      }
    });
  });

  describe("deterministic behavior", () => {
    it("produces identical result for identical inputs", () => {
      const planA = buildValidReadOnlyPlan();
      const planB = buildValidReadOnlyPlan();

      const resultA = assessRuntimePlanConsumption(planA);
      const resultB = assessRuntimePlanConsumption(planB);

      expect(resultA).toEqual(resultB);
    });

    it("does not mutate the input plan", () => {
      const plan = buildValidReadOnlyPlan();
      const frozen = Object.freeze({ ...plan, permissions: Object.freeze({ ...plan.permissions }), checkpoints: Object.freeze([...plan.checkpoints]) });
      
      // This should not throw — the function only reads, never writes
      expect(() => assessRuntimePlanConsumption(frozen as RuntimePlan)).not.toThrow();
    });
  });
});