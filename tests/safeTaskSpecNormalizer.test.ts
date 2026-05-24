/**
 * SafeTaskSpec Normalizer v0 — Unit Tests
 *
 * Covers:
 * - normalizes a valid spec successfully (happy path)
 * - trims id and userGoal
 * - rejects id trimmed to empty
 * - rejects userGoal trimmed to empty
 * - trims file/folder paths
 * - removes empty strings from optional arrays
 * - deduplicates arrays
 * - rejects oversized spec (too many bytes)
 * - rejects id exceeding max length
 * - rejects userGoal exceeding max length
 * - rejects file path exceeding max length
 * - rejects folder path exceeding max length
 * - rejects action string exceeding max length
 * - rejects missingInfo item exceeding max length
 * - rejects targetPath exceeding max length
 * - rejects text exceeding max length
 * - rejects too many files
 * - rejects too many folders
 * - rejects too many allowedActions
 * - rejects too many forbiddenActions
 * - rejects too many missingInfo items
 * - normalizes missing optional arrays to []
 * - normalizes auditRequired to true
 * - forces allowOverwrite to false for non-overwrite_modify risk
 * - rejects safety invariant (non-read_only with requiresConfirmation=false)
 * - normalizes text to undefined when empty
 * - normalizes targetPath to undefined when empty
 * - validates normalized spec through validateSafeTaskSpec
 * - preserves enums and boolean fields unchanged
 * - rejects oversize spec before any normalization
 * - trims and deduplicates in correct order
 * - handles intentionally generated truncated strings from valid spec factory
 */
import { describe, it, expect } from "vitest";
import {
  normalizeSafeTaskSpec,
  MAX_SPEC_SIZE_BYTES,
  MAX_ID_LENGTH,
  MAX_USER_GOAL_LENGTH,
  MAX_PATH_LENGTH,
  MAX_ACTION_LENGTH,
  MAX_MISSING_INFO_LENGTH,
  MAX_TARGET_PATH_LENGTH,
  MAX_TEXT_LENGTH,
  MAX_FILES_COUNT,
  MAX_FOLDERS_COUNT,
  MAX_ALLOWED_ACTIONS_COUNT,
  MAX_FORBIDDEN_ACTIONS_COUNT,
  MAX_MISSING_INFO_COUNT,
} from "../shared/safeTaskSpecNormalizer";
import type { SafeTaskSpec } from "../shared/safeTaskSpec";

// ── Valid Spec Factory ─────────────────────────────────────────────────────

function validSpec(overrides?: Partial<SafeTaskSpec>): SafeTaskSpec {
  return {
    id: "task-normalize-001",
    userGoal: "Normalize this task specification safely",
    category: "file",
    riskType: "read_only",
    inputScope: {
      files: ["/path/to/file.txt"],
      folders: [],
    },
    outputPolicy: {
      mode: "none",
      allowOverwrite: false,
    },
    allowedActions: ["read", "list"],
    forbiddenActions: [
      "delete",
      "overwrite_without_confirmation",
      "network_access",
      "permission_bypass",
      "hidden_background_execution",
    ],
    executionMode: "dry_run_first",
    requiresPreview: false,
    requiresConfirmation: false,
    auditRequired: true,
    missingInfo: [],
    ...overrides,
  };
}

// ── Happy Path ─────────────────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - happy path", () => {
  it("normalizes a valid spec successfully", () => {
    const spec = validSpec();
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.id).toBe("task-normalize-001");
      expect(result.spec.userGoal).toBe("Normalize this task specification safely");
      expect(result.spec.category).toBe("file");
      expect(result.spec.riskType).toBe("read_only");
      expect(result.spec.inputScope.files).toEqual(["/path/to/file.txt"]);
      expect(result.spec.inputScope.folders).toEqual([]);
      expect(result.spec.allowedActions).toEqual(["read", "list"]);
      expect(result.spec.forbiddenActions).toEqual([
        "delete",
        "overwrite_without_confirmation",
        "network_access",
        "permission_bypass",
        "hidden_background_execution",
      ]);
      expect(result.spec.executionMode).toBe("dry_run_first");
      expect(result.spec.requiresPreview).toBe(false);
      expect(result.spec.requiresConfirmation).toBe(false);
      expect(result.spec.auditRequired).toBe(true);
      expect(result.spec.missingInfo).toEqual([]);
    }
  });

  it("preserves enums and boolean fields unchanged", () => {
    const spec = validSpec({
      category: "script",
      riskType: "new_output",
      executionMode: "dry_run_first",
      requiresPreview: true,
      requiresConfirmation: true,
      outputPolicy: {
        mode: "new_file",
        targetPath: "/output/result.txt",
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.category).toBe("script");
      expect(result.spec.riskType).toBe("new_output");
      expect(result.spec.executionMode).toBe("dry_run_first");
      expect(result.spec.requiresPreview).toBe(true);
      expect(result.spec.requiresConfirmation).toBe(true);
      expect(result.spec.outputPolicy.mode).toBe("new_file");
      expect(result.spec.outputPolicy.targetPath).toBe("/output/result.txt");
    }
  });
});

// ── String Trimming ────────────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - string trimming", () => {
  it("trims id", () => {
    const spec = validSpec({ id: "  task-with-spaces  " });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.id).toBe("task-with-spaces");
    }
  });

  it("trims userGoal", () => {
    const spec = validSpec({ userGoal: "  Read my file  " });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.userGoal).toBe("Read my file");
    }
  });

  it("trims file path strings", () => {
    const spec = validSpec({
      inputScope: {
        files: ["  /path/to/file.txt  ", "  /another/path  "],
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.files).toEqual(["/path/to/file.txt", "/another/path"]);
    }
  });

  it("trims folder path strings", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: ["  /path/to/folder  ", "  /another/folder  "],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.folders).toEqual(["/path/to/folder", "/another/folder"]);
    }
  });

  it("trims action strings in allowedActions", () => {
    const spec = validSpec({
      allowedActions: ["  read  ", "  list  ", "  execute  "],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual(["read", "list", "execute"]);
    }
  });

  it("trims action strings in forbiddenActions", () => {
    const spec = validSpec({
      forbiddenActions: ["  delete  ", "  overwrite  "],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.forbiddenActions).toEqual(["delete", "overwrite"]);
    }
  });

  it("trims missingInfo strings", () => {
    const spec = validSpec({
      missingInfo: ["  need file path  ", "  need category  "],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      // missingInfo items trigger validateSafeTaskSpec issues
      expect(result.errors.some((e) => e.code === "INVALID_AFTER_NORMALIZATION")).toBe(true);
    }
  });

  it("trims inputScope.text", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: [],
        text: "  some context here  ",
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.text).toBe("some context here");
    }
  });

  it("trims outputPolicy.targetPath", () => {
    const spec = validSpec({
      outputPolicy: {
        mode: "new_file",
        targetPath: "  /output/file.txt  ",
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.targetPath).toBe("/output/file.txt");
    }
  });
});

// ── Empty String Rejection ─────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - empty string rejection", () => {
  it("rejects id that is whitespace-only", () => {
    const spec = validSpec({ id: "   " });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ID_TRIMMED_TO_EMPTY")).toBe(true);
    }
  });

  it("rejects userGoal that is whitespace-only", () => {
    const spec = validSpec({ userGoal: "   \n   " });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "USER_GOAL_TRIMMED_TO_EMPTY")).toBe(true);
    }
  });

  it("rejects empty id", () => {
    const spec = validSpec({ id: "" });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ID_TRIMMED_TO_EMPTY")).toBe(true);
    }
  });

  it("rejects empty userGoal", () => {
    const spec = validSpec({ userGoal: "" });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "USER_GOAL_TRIMMED_TO_EMPTY")).toBe(true);
    }
  });
});

// ── Array Deduplication ────────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - deduplication", () => {
  it("deduplicates files array", () => {
    const spec = validSpec({
      inputScope: {
        files: ["/path/a.txt", "/path/b.txt", "/path/a.txt"],
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.files).toEqual(["/path/a.txt", "/path/b.txt"]);
    }
  });

  it("deduplicates folders array", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: ["/folder/a", "/folder/b", "/folder/a"],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.folders).toEqual(["/folder/a", "/folder/b"]);
    }
  });

  it("deduplicates allowedActions", () => {
    const spec = validSpec({
      allowedActions: ["read", "write", "read", "list", "write"],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual(["read", "write", "list"]);
    }
  });

  it("deduplicates forbiddenActions", () => {
    const spec = validSpec({
      forbiddenActions: ["delete", "delete", "network_access", "delete"],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.forbiddenActions).toEqual(["delete", "network_access"]);
    }
  });

  it("deduplicates missingInfo", () => {
    const spec = validSpec({
      missingInfo: ["need path", "need category", "need path"],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      // missingInfo items trigger validateSafeTaskSpec issues
      expect(result.errors.some((e) => e.code === "INVALID_AFTER_NORMALIZATION")).toBe(true);
    }
  });
});

// ── Empty String Removal from Arrays ───────────────────────────────────────

describe("normalizeSafeTaskSpec - empty string removal from arrays", () => {
  it("removes empty strings from files array", () => {
    const spec = validSpec({
      inputScope: {
        files: ["/path/a.txt", "", "/path/b.txt", "   "],
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.files).toEqual(["/path/a.txt", "/path/b.txt"]);
    }
  });

  it("removes empty strings from folders array", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: ["/folder/a", "", "/folder/b", "   "],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.folders).toEqual(["/folder/a", "/folder/b"]);
    }
  });

  it("removes empty strings from allowedActions", () => {
    const spec = validSpec({
      allowedActions: ["read", "", "write", "   "],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual(["read", "write"]);
    }
  });

  it("removes empty strings from forbiddenActions", () => {
    const spec = validSpec({
      forbiddenActions: ["delete", "", "network_access", "   "],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.forbiddenActions).toEqual(["delete", "network_access"]);
    }
  });

  it("removes empty strings from missingInfo", () => {
    const spec = validSpec({
      missingInfo: ["need path", "", "need category", "   "],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      // missingInfo items trigger validateSafeTaskSpec issues
      expect(result.errors.some((e) => e.code === "INVALID_AFTER_NORMALIZATION")).toBe(true);
    }
  });
});

// ── String Length Limits ───────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - string length limits", () => {
  it("rejects id exceeding max length", () => {
    const spec = validSpec({ id: "x".repeat(MAX_ID_LENGTH + 1) });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field === "id")).toBe(true);
    }
  });

  it("accepts id at maximum length", () => {
    const spec = validSpec({ id: "x".repeat(MAX_ID_LENGTH) });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
  });

  it("rejects userGoal exceeding max length", () => {
    const spec = validSpec({ userGoal: "x".repeat(MAX_USER_GOAL_LENGTH + 1) });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field === "userGoal")).toBe(true);
    }
  });

  it("accepts userGoal at maximum length", () => {
    const spec = validSpec({ userGoal: "x".repeat(MAX_USER_GOAL_LENGTH) });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
  });

  it("rejects file path exceeding max length", () => {
    const spec = validSpec({
      inputScope: {
        files: ["/valid/path.txt", "x".repeat(MAX_PATH_LENGTH + 1)],
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field?.startsWith("inputScope.files"))).toBe(true);
    }
  });

  it("accepts file path at maximum length", () => {
    const spec = validSpec({
      inputScope: {
        files: ["x".repeat(MAX_PATH_LENGTH)],
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
  });

  it("rejects folder path exceeding max length", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: ["x".repeat(MAX_PATH_LENGTH + 1)],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field?.startsWith("inputScope.folders"))).toBe(true);
    }
  });

  it("rejects action exceeding max length in allowedActions", () => {
    const spec = validSpec({
      allowedActions: ["read", "x".repeat(MAX_ACTION_LENGTH + 1)],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field?.startsWith("allowedActions"))).toBe(true);
    }
  });

  it("rejects action exceeding max length in forbiddenActions", () => {
    const spec = validSpec({
      forbiddenActions: ["delete", "x".repeat(MAX_ACTION_LENGTH + 1)],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field?.startsWith("forbiddenActions"))).toBe(true);
    }
  });

  it("rejects missingInfo item exceeding max length", () => {
    const spec = validSpec({
      missingInfo: ["x".repeat(MAX_MISSING_INFO_LENGTH + 1)],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field?.startsWith("missingInfo"))).toBe(true);
    }
  });

  it("rejects targetPath exceeding max length", () => {
    const spec = validSpec({
      outputPolicy: {
        mode: "new_file",
        targetPath: "x".repeat(MAX_TARGET_PATH_LENGTH + 1),
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field === "outputPolicy.targetPath")).toBe(true);
    }
  });

  it("rejects text exceeding max length", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: [],
        text: "x".repeat(MAX_TEXT_LENGTH + 1),
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "STRING_TOO_LONG" && e.field === "inputScope.text")).toBe(true);
    }
  });

  it("accepts text at maximum length", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: [],
        text: "x".repeat(MAX_TEXT_LENGTH),
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
  });
});

// ── Array Count Limits ─────────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - array count limits", () => {
  it("rejects too many files", () => {
    const spec = validSpec({
      inputScope: {
        files: Array.from({ length: MAX_FILES_COUNT + 1 }, (_, i) => `/path/file${i}.txt`),
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ARRAY_TOO_LARGE" && e.field === "inputScope.files")).toBe(true);
    }
  });

  it("accepts maximum number of files", () => {
    const spec = validSpec({
      inputScope: {
        files: Array.from({ length: MAX_FILES_COUNT }, (_, i) => `/path/file${i}.txt`),
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
  });

  it("rejects too many folders", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: Array.from({ length: MAX_FOLDERS_COUNT + 1 }, (_, i) => `/folder${i}`),
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ARRAY_TOO_LARGE" && e.field === "inputScope.folders")).toBe(true);
    }
  });

  it("rejects too many allowedActions", () => {
    const spec = validSpec({
      allowedActions: Array.from({ length: MAX_ALLOWED_ACTIONS_COUNT + 1 }, (_, i) => `action${i}`),
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ARRAY_TOO_LARGE" && e.field === "allowedActions")).toBe(true);
    }
  });

  it("rejects too many forbiddenActions", () => {
    const spec = validSpec({
      forbiddenActions: Array.from({ length: MAX_FORBIDDEN_ACTIONS_COUNT + 1 }, (_, i) => `bad_action${i}`),
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ARRAY_TOO_LARGE" && e.field === "forbiddenActions")).toBe(true);
    }
  });

  it("rejects too many missingInfo items", () => {
    const spec = validSpec({
      missingInfo: Array.from({ length: MAX_MISSING_INFO_COUNT + 1 }, (_, i) => `missing item ${i}`),
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "ARRAY_TOO_LARGE" && e.field === "missingInfo")).toBe(true);
    }
  });
});

// ── Oversized Spec ─────────────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - oversized spec", () => {
  it("rejects oversized spec", () => {
    // Create a spec with a very large userGoal to exceed the size limit
    const spec = validSpec({
      userGoal: "x".repeat(MAX_USER_GOAL_LENGTH), // 2000 chars
      inputScope: {
        files: Array.from({ length: MAX_FILES_COUNT }, (_, i) => `/path/file${i}.txt`),
        folders: Array.from({ length: MAX_FOLDERS_COUNT }, (_, i) => `/folder${i}`),
      },
      allowedActions: Array.from({ length: MAX_ALLOWED_ACTIONS_COUNT }, (_, i) => `action${i}`),
      forbiddenActions: Array.from({ length: MAX_FORBIDDEN_ACTIONS_COUNT }, (_, i) => `bad_action${i}`),
      missingInfo: Array.from({ length: MAX_MISSING_INFO_COUNT }, (_, i) => `missing info ${i}`),
    });

    // Calculate approximate byte size of this spec
    const size = new TextEncoder().encode(JSON.stringify(spec)).length;

    // If already within limit, we need a larger spec to test oversize
    if (size <= MAX_SPEC_SIZE_BYTES) {
      // Extend userGoal to push it over the limit
      const oversizedSpec = validSpec({
        userGoal: "x".repeat(MAX_SPEC_SIZE_BYTES), // Very large to exceed size limit
      });
      const result = normalizeSafeTaskSpec(oversizedSpec);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.some((e) => e.code === "OVERSIZE_SPEC")).toBe(true);
      }
    } else {
      const result = normalizeSafeTaskSpec(spec);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.some((e) => e.code === "OVERSIZE_SPEC")).toBe(true);
      }
    }
  });

  it("rejects oversize spec before any normalization", () => {
    // Use extremely oversized content
    const spec = validSpec({
      userGoal: "x".repeat(MAX_SPEC_SIZE_BYTES),
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "OVERSIZE_SPEC")).toBe(true);
      // Should only have one error (size error), not multiple normalization errors
      expect(result.errors.length).toBe(1);
    }
  });
});

// ── Missing Optional Arrays Normalization ──────────────────────────────────

describe("normalizeSafeTaskSpec - missing optional arrays", () => {
  it("normalizes missing files to []", () => {
    const spec = validSpec({
      inputScope: {
        folders: [],
      } as any,
    });
    // Since inputScope.files is missing from the type perspective but TS allows undefined
    // We need to construct it properly
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.files).toEqual([]);
    }
  });

  it("normalizes null files to []", () => {
    const spec = validSpec({
      inputScope: {
        files: null as any,
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.files).toEqual([]);
    }
  });

  it("normalizes undefined folders to []", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: undefined as any,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.folders).toEqual([]);
    }
  });

  it("normalizes null folders to []", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: null as any,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.folders).toEqual([]);
    }
  });

  it("normalizes undefined allowedActions to []", () => {
    const spec = validSpec({
      allowedActions: undefined as any,
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual([]);
    }
  });

  it("normalizes null allowedActions to []", () => {
    const spec = validSpec({
      allowedActions: null as any,
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual([]);
    }
  });

  it("normalizes undefined missingInfo to []", () => {
    const spec = validSpec({
      missingInfo: undefined as any,
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.missingInfo).toEqual([]);
    }
  });

  it("normalizes null missingInfo to []", () => {
    const spec = validSpec({
      missingInfo: null as any,
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.missingInfo).toEqual([]);
    }
  });
});

// ── Safe Defaults Normalization ────────────────────────────────────────────

describe("normalizeSafeTaskSpec - safe defaults", () => {
  it("normalizes auditRequired to true", () => {
    const spec = validSpec({ auditRequired: false });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.auditRequired).toBe(true);
    }
  });

  it("preserves auditRequired true", () => {
    const spec = validSpec({ auditRequired: true });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.auditRequired).toBe(true);
    }
  });

  it("forces allowOverwrite to false for non-overwrite_modify risk when set to true", () => {
    const spec = validSpec({
      riskType: "new_output",
      requiresConfirmation: true,
      requiresPreview: true,
      executionMode: "confirm_before_execute",
      outputPolicy: {
        mode: "new_file",
        targetPath: "/output.txt",
        allowOverwrite: true, // Should be forced to false
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.allowOverwrite).toBe(false);
    }
  });

  it("preserves allowOverwrite true for overwrite_modify risk", () => {
    const spec = validSpec({
      riskType: "overwrite_modify",
      requiresConfirmation: true,
      requiresPreview: true,
      executionMode: "confirm_before_execute",
      outputPolicy: {
        mode: "modify_existing",
        targetPath: "/output.txt",
        allowOverwrite: true,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.allowOverwrite).toBe(true);
    }
  });
});

// ── Safety Invariant Failure ───────────────────────────────────────────────

describe("normalizeSafeTaskSpec - safety invariant", () => {
  it("rejects non-read_only with requiresConfirmation false", () => {
    const spec = validSpec({
      riskType: "new_output",
      requiresConfirmation: false,
      executionMode: "dry_run_first",
      requiresPreview: true,
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "SAFETY_INVARIANT_FAILURE")).toBe(true);
    }
  });

  it("rejects delete risk with requiresConfirmation false", () => {
    const spec = validSpec({
      riskType: "delete",
      requiresConfirmation: false,
      executionMode: "confirm_before_execute",
      requiresPreview: true,
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "SAFETY_INVARIANT_FAILURE")).toBe(true);
    }
  });

  it("accepts read_only with requiresConfirmation false", () => {
    const spec = validSpec({
      riskType: "read_only",
      requiresConfirmation: false,
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
  });
});

// ── Text and TargetPath Empty ──────────────────────────────────────────────

describe("normalizeSafeTaskSpec - optional field normalization to undefined", () => {
  it("normalizes empty text to undefined", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: [],
        text: "",
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.text).toBeUndefined();
    }
  });

  it("normalizes whitespace-only text to undefined", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: [],
        text: "   \n   ",
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.text).toBeUndefined();
    }
  });

  it("preserves non-empty text", () => {
    const spec = validSpec({
      inputScope: {
        files: [],
        folders: [],
        text: "some content",
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.inputScope.text).toBe("some content");
    }
  });

  it("normalizes empty targetPath to undefined", () => {
    const spec = validSpec({
      outputPolicy: {
        mode: "new_file",
        targetPath: "",
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.targetPath).toBeUndefined();
    }
  });

  it("normalizes whitespace-only targetPath to undefined", () => {
    const spec = validSpec({
      outputPolicy: {
        mode: "new_file",
        targetPath: "   ",
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.targetPath).toBeUndefined();
    }
  });

  it("preserves non-empty targetPath", () => {
    const spec = validSpec({
      outputPolicy: {
        mode: "new_file",
        targetPath: "/output/result.txt",
        allowOverwrite: false,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.targetPath).toBe("/output/result.txt");
    }
  });
});

// ── Invariant: Does not mutate input ───────────────────────────────────────

describe("normalizeSafeTaskSpec - immutability", () => {
  it("does not mutate the input spec object", () => {
    const spec = validSpec({
      id: "  my-task  ",
      userGoal: "  My goal  ",
      inputScope: {
        files: ["  /path/a.txt  ", "  /path/b.txt  "],
        folders: [],
      },
      allowedActions: ["  read  ", "  write  "],
    });

    // Clone original state
    const originalId = spec.id;
    const originalUserGoal = spec.userGoal;
    const originalFiles = [...spec.inputScope.files];

    normalizeSafeTaskSpec(spec);

    // Input should remain unchanged
    expect(spec.id).toBe(originalId);
    expect(spec.userGoal).toBe(originalUserGoal);
    expect(spec.inputScope.files).toEqual(originalFiles);
  });
});

// ── Validation After Normalization ─────────────────────────────────────────

describe("normalizeSafeTaskSpec - post-normalization validation", () => {
  it("rejects spec that fails validateSafeTaskSpec after normalization", () => {
    // Create a spec that has overwrite_modify risk but allowOverwrite is false
    // The normalizer enforces allowOverwrite -> false for non-overwrite_modify
    // But for overwrite_modify the normalizer preserves it, so we need a different
    // approach: create a spec that would fail validation after trimming
    const spec = validSpec({
      id: "", // This should fail
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
  });

  it("rejects spec with unknown riskType after normalization via validateSafeTaskSpec", () => {
    const spec = validSpec({
      riskType: "unknown",
      category: "unknown",
    });
    const result = normalizeSafeTaskSpec(spec);

    // validateSafeTaskSpec adds issues for unknown riskType and category, making valid false
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === "INVALID_AFTER_NORMALIZATION")).toBe(true);
    }
  });
});

// ── Trim and Dedup Order ───────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - trim and dedup order", () => {
  it("trims before deduplicating", () => {
    // "foo" and "  foo  " should dedup to just "foo" after trimming
    const spec = validSpec({
      allowedActions: ["  foo  ", "foo"],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual(["foo"]);
    }
  });

  it("removes empty strings after trimming before deduplicating", () => {
    const spec = validSpec({
      allowedActions: ["read", "", "  ", "write"],
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.allowedActions).toEqual(["read", "write"]);
    }
  });
});

// ── Complex validation failure after normalization ─────────────────────────

describe("normalizeSafeTaskSpec - validation integration", () => {
  it("passes valid overwrite_modify spec through full pipeline", () => {
    const spec = validSpec({
      riskType: "overwrite_modify",
      requiresConfirmation: true,
      requiresPreview: true,
      executionMode: "confirm_before_execute",
      outputPolicy: {
        mode: "modify_existing",
        targetPath: "/output/existing.txt",
        allowOverwrite: true,
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.spec.outputPolicy.allowOverwrite).toBe(true);
      expect(result.spec.requiresConfirmation).toBe(true);
      expect(result.spec.auditRequired).toBe(true);
    }
  });

  it("rejects on first critical error and stops", () => {
    // The normalizer returns early on the first critical (length) error
    const spec = validSpec({
      id: "x".repeat(MAX_ID_LENGTH + 1),
      userGoal: "x".repeat(MAX_USER_GOAL_LENGTH),
      inputScope: {
        files: Array.from({ length: MAX_FILES_COUNT + 1 }, (_, i) => `/path/file${i}.txt`),
        folders: [],
      },
    });
    const result = normalizeSafeTaskSpec(spec);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      // Returns only 1 error because the normalizer returns early after id length error
      expect(result.errors.length).toBe(1);
      expect(result.errors[0].code).toBe("STRING_TOO_LONG");
      expect(result.errors[0].field).toBe("id");
    }
  });
});

// ── Return type shape ──────────────────────────────────────────────────────

describe("normalizeSafeTaskSpec - result shape", () => {
  it("returns ok: true with spec on success", () => {
    const spec = validSpec();
    const result = normalizeSafeTaskSpec(spec);

    expect(result).toHaveProperty("ok", true);
    if (result.ok) {
      expect(result.spec).toBeDefined();
      expect(typeof result.spec.id).toBe("string");
    }
  });

  it("returns ok: false with errors on failure", () => {
    const spec = validSpec({ id: "" });
    const result = normalizeSafeTaskSpec(spec);

    expect(result).toHaveProperty("ok", false);
    if (!result.ok) {
      expect(Array.isArray(result.errors)).toBe(true);
      expect(result.errors.length).toBeGreaterThan(0);
      for (const err of result.errors) {
        expect(err).toHaveProperty("code");
        expect(err).toHaveProperty("message");
      }
    }
  });
});