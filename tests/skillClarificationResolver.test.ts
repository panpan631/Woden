/**
 * SkillClarificationResolver v0 — Tests
 *
 * Tests for the deterministic clarification answer resolver.
 *
 * Covers:
 * - Missing action → resolution produces updated draft with correct capability
 * - Missing output type → resolution produces draft with correct outputTypes
 * - Vague goal → resolution differentiates preview vs analysis
 * - Defer answer → remains needs_clarification (stillVague)
 * - Free-text format → produces correct output type
 * - Conflict detection → issues flagged when answer conflicts with draft risk
 * - Blocking issues → isDraftFullyResolved returns false
 * - No execution fields → isResolutionResultProtocolOnly returns true
 * - Immutability → inputs are not mutated
 */

import { describe, it, expect } from "vitest";
import {
  resolveClarificationAnswer,
  isDraftFullyResolved,
  isResolutionResultProtocolOnly,
  type SkillClarificationAnswer,
  type SkillClarificationResolutionResult,
} from "../shared/skillClarificationResolver";
import type {
  SkillClarificationQuestion,
  SkillClarificationOption,
  SkillClarificationReason,
} from "../shared/skillClarification";
import type { SkillDraft } from "../shared/skillDraft";

// ── Factory helpers ──────────────────────────────────────────────────────────

function createDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return {
    id: "sd_test_00000001",
    sourceIntentUserGoal: "处理一下",
    proposedSkillName: "Unknown Request - Process",
    domain: "",
    capabilityCategory: "data_processing",
    capabilityType: "unknown",
    riskType: "unknown",
    authorityBoundary: "local_read_only",
    approvalState: "changes_requested",
    inputTypes: [],
    outputTypes: [],
    allowedActions: ["read_file"],
    forbiddenActions: ["delete", "overwrite", "network_access", "install_dependency", "modify_existing_files"],
    isReadOnly: false,
    requiresUserConfirmation: true,
    requiresPreview: true,
    missingInfo: ["concrete_action_or_format"],
    reviewStatus: "needs_clarification",
    ...overrides,
  };
}

function createMissingActionQuestion(): SkillClarificationQuestion {
  return {
    question: "What action would you like to perform?",
    category: "missing_action",
    options: Object.freeze([
      { label: "View", description: "Preview or display the file contents", actionValue: "view", resolvesClarification: true },
      { label: "Convert", description: "Change the file format", actionValue: "convert", resolvesClarification: true },
      { label: "Rename", description: "Rename the file or folder", actionValue: "rename", resolvesClarification: true },
      { label: "Delete request", description: "Request deletion of files or folders", actionValue: "delete", resolvesClarification: true },
      { label: "Summarize", description: "Generate a summary or report", actionValue: "summarize", resolvesClarification: true },
      { label: "Ask me later", description: "Skip this request for now", actionValue: "defer", resolvesClarification: false },
    ]),
    reason: {
      message: "The request does not specify what action to take",
      missingFields: ["detectedAction"],
      triggeredBy: ["vague_intent_detected", "concrete_action_or_format"],
    },
    blocksRuntimeMapping: true,
  };
}

function createMissingOutputTypeQuestion(): SkillClarificationQuestion {
  return {
    question: "What output format would you like?",
    category: "missing_output_type",
    options: Object.freeze([
      { label: "PDF", description: "Export as PDF document", actionValue: "pdf", resolvesClarification: true },
      { label: "PNG", description: "Export as PNG image", actionValue: "png", resolvesClarification: true },
      { label: "JPG", description: "Export as JPG image", actionValue: "jpg", resolvesClarification: true },
      { label: "DXF", description: "Export as DXF CAD format", actionValue: "dxf", resolvesClarification: true },
      { label: "DWG", description: "Export as DWG CAD format", actionValue: "dwg", resolvesClarification: true },
      { label: "Provide target format", description: "Specify a different output format", actionValue: "other", resolvesClarification: true },
    ]),
    reason: {
      message: "The request indicates a conversion or export but the target output format is not specified",
      missingFields: ["output_format"],
      triggeredBy: ["output_format", "target_files_or_formats"],
    },
    blocksRuntimeMapping: true,
  };
}

function createMissingInputTypeQuestion(): SkillClarificationQuestion {
  return {
    question: "What type of file would you like to work with?",
    category: "missing_input_type",
    options: Object.freeze([
      { label: "DXF", description: "DXF CAD drawing file", actionValue: "dxf", resolvesClarification: true },
      { label: "PDF", description: "PDF document", actionValue: "pdf", resolvesClarification: true },
      { label: "CSV", description: "CSV spreadsheet data", actionValue: "csv", resolvesClarification: true },
      { label: "Image", description: "Image file (PNG, JPG, etc.)", actionValue: "image", resolvesClarification: true },
      { label: "Text", description: "Text or markdown file", actionValue: "text", resolvesClarification: true },
      { label: "Provide file type", description: "Specify a different file type", actionValue: "other", resolvesClarification: true },
    ]),
    reason: {
      message: "The request does not specify what type of file to process",
      missingFields: ["detectedInputTypes"],
      triggeredBy: ["target_files_or_formats"],
    },
    blocksRuntimeMapping: true,
  };
}

function createVagueGoalQuestion(): SkillClarificationQuestion {
  return {
    question: "Would you like to preview/view the content or get an analysis/summary?",
    category: "vague_goal",
    options: Object.freeze([
      { label: "Preview", description: "Preview or view the contents", actionValue: "preview", resolvesClarification: true },
      { label: "Analysis", description: "Analyze or summarize the contents", actionValue: "analyze", resolvesClarification: true },
      { label: "Ask me later", description: "Skip this request for now", actionValue: "defer", resolvesClarification: false },
    ]),
    reason: {
      message: "The request is too vague to determine the intended action",
      missingFields: ["intent"],
      triggeredBy: ["vague_intent_detected"],
    },
    blocksRuntimeMapping: true,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// Missing Action Resolution
// ══════════════════════════════════════════════════════════════════════════════

describe("missing_action resolution", () => {
  it("resolves view action → updates capabilityType to viewer, riskType to read_only", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.capabilityType).toBe("viewer");
    expect(result.updatedDraft!.riskType).toBe("read_only");
    expect(result.updatedDraft!.isReadOnly).toBe(true);
    expect(result.updatedDraft!.reviewStatus).toBe("draft");
    expect(result.resolvedMissingInfo).toContain("concrete_action");
    expect(result.resolvedMissingInfo).toContain("concrete_action_or_format");
  });

  it("resolves convert action → updates capabilityType to converter, riskType to new_output", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "convert" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.capabilityType).toBe("converter");
    expect(result.updatedDraft!.riskType).toBe("new_output");
    expect(result.updatedDraft!.requiresUserConfirmation).toBe(true);
  });

  it("resolves delete action → updates riskType to delete, requiresUserConfirmation remains true", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "delete" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.riskType).toBe("delete");
    expect(result.updatedDraft!.requiresUserConfirmation).toBe(true);
    expect(result.updatedDraft!.allowedActions).toContain("delete_file");
  });

  it("resolves rename action → updates riskType to overwrite_modify, allowedActions includes rename", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "rename" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.riskType).toBe("overwrite_modify");
    expect(result.updatedDraft!.allowedActions).toContain("rename");
  });

  it("defer answer → still needs clarification, updatedDraft is null", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "defer" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(true);
    expect(result.updatedDraft).toBeNull();
    expect(result.confidence).toBe("low");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Missing Output Type Resolution
// ══════════════════════════════════════════════════════════════════════════════

describe("missing_output_type resolution", () => {
  it("resolves PDF → outputTypes contains 'pdf'", () => {
    const draft = createDraft({
      detectedAction: "convert",
      riskType: "new_output",
      missingInfo: ["output_format"],
    });
    const question = createMissingOutputTypeQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "pdf" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.outputTypes).toContain("pdf");
    expect(result.updatedDraft!.reviewStatus).toBe("draft");
  });

  it("resolves DXF → outputTypes contains 'dxf'", () => {
    const draft = createDraft({
      missingInfo: ["output_format"],
    });
    const question = createMissingOutputTypeQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "dxf" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.outputTypes).toContain("dxf");
    expect(result.updatedDraft!.outputTypes).not.toContain("pdf");
  });

  it("resolves with free-text format → outputTypes uses the free text", () => {
    const draft = createDraft({
      missingInfo: ["output_format"],
    });
    const question = createMissingOutputTypeQuestion();
    const answer: SkillClarificationAnswer = {
      selectedOption: "other",
      freeTextAnswer: "svg",
    };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.outputTypes).toContain("svg");
    expect(result.confidence).toBe("high");
  });

  it("resolves with free-text unknown format → outputTypes includes the raw string", () => {
    const draft = createDraft({
      missingInfo: ["output_format"],
    });
    const question = createMissingOutputTypeQuestion();
    const answer: SkillClarificationAnswer = {
      selectedOption: "other",
      freeTextAnswer: "step",
    };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.outputTypes).toContain("step");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Missing Input Type Resolution
// ══════════════════════════════════════════════════════════════════════════════

describe("missing_input_type resolution", () => {
  it("resolves PDF → inputTypes contains 'pdf'", () => {
    const draft = createDraft({
      missingInfo: ["target_files_or_formats"],
    });
    const question = createMissingInputTypeQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "pdf" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.inputTypes).toContain("pdf");
    expect(result.resolvedMissingInfo).toContain("target_files_or_formats");
  });

  it("resolves with free-text → inputTypes uses the free text", () => {
    const draft = createDraft({
      missingInfo: ["target_files_or_formats"],
    });
    const question = createMissingInputTypeQuestion();
    const answer: SkillClarificationAnswer = {
      selectedOption: "other",
      freeTextAnswer: "dwg",
    };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.inputTypes).toContain("dwg");
    expect(result.confidence).toBe("high");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Vague Goal Resolution
// ══════════════════════════════════════════════════════════════════════════════

describe("vague_goal resolution", () => {
  it("preview → updates capabilityType to viewer, riskType to read_only", () => {
    const draft = createDraft({
      capabilityType: "unknown",
      riskType: "unknown",
      missingInfo: ["needs_clarification", "concrete_action_or_format"],
    });
    const question = createVagueGoalQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "preview" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.capabilityType).toBe("viewer");
    expect(result.updatedDraft!.riskType).toBe("read_only");
    expect(result.updatedDraft!.isReadOnly).toBe(true);
    expect(result.updatedDraft!.reviewStatus).toBe("draft");
  });

  it("analysis → updates capabilityType to analysis, riskType to read_only", () => {
    const draft = createDraft({
      capabilityType: "unknown",
      riskType: "unknown",
      missingInfo: ["needs_clarification", "concrete_action_or_format"],
    });
    const question = createVagueGoalQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "analyze" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(false);
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.capabilityType).toBe("analysis");
    expect(result.updatedDraft!.riskType).toBe("read_only");
    expect(result.updatedDraft!.isReadOnly).toBe(true);
  });

  it("defer → still needs clarification, updatedDraft is null", () => {
    const draft = createDraft({
      missingInfo: ["needs_clarification", "concrete_action_or_format"],
    });
    const question = createVagueGoalQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "defer" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.stillNeedsClarification).toBe(true);
    expect(result.updatedDraft).toBeNull();
    expect(result.confidence).toBe("low");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Conflict Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("conflict detection", () => {
  it("detects conflict when original draft is delete and answer is read-only", () => {
    const draft = createDraft({
      riskType: "delete",
      capabilityType: "file_workflow",
      inputTypes: ["dxf"],
      missingInfo: ["concrete_action"],
    });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    // Still produces a draft (user explicitly chose)
    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.riskType).toBe("read_only");

    // But flags the conflict
    const riskConflict = result.issues.find((i) => i.field === "riskType");
    expect(riskConflict).toBeDefined();
    expect(riskConflict!.message).toContain("delete");
    expect(riskConflict!.isBlocking).toBe(false);
  });

  it("detects conflict when original draft is read_only and answer is delete", () => {
    const draft = createDraft({
      riskType: "read_only",
      isReadOnly: true,
      requiresUserConfirmation: false,
      missingInfo: ["concrete_action"],
    });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "delete" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    expect(result.updatedDraft!.riskType).toBe("delete");

    const riskConflict = result.issues.find((i) => i.field === "riskType");
    expect(riskConflict).toBeDefined();
    expect(riskConflict!.message).toContain("read_only");
    expect(riskConflict!.isBlocking).toBe(false);
  });

  it("no conflict when original draft is unknown and answer is view", () => {
    const draft = createDraft({
      riskType: "unknown",
      missingInfo: ["concrete_action"],
    });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.issues.length).toBe(0);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// isDraftFullyResolved
// ══════════════════════════════════════════════════════════════════════════════

describe("isDraftFullyResolved", () => {
  it("returns true when draft is resolved with no blocking issues", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(isDraftFullyResolved(result)).toBe(true);
  });

  it("returns false when draft is still vague (defer)", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "defer" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(isDraftFullyResolved(result)).toBe(false);
  });

  it("returns true even with non-blocking conflict issues", () => {
    const draft = createDraft({
      riskType: "delete",
      missingInfo: ["concrete_action"],
    });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    // Has non-blocking issues but draft is still resolved
    expect(result.issues.length).toBeGreaterThan(0);
    expect(isDraftFullyResolved(result)).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Protocol-only Invariant
// ══════════════════════════════════════════════════════════════════════════════

describe("protocol-only invariants", () => {
  it("resolution result contains no execution-related fields", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(isResolutionResultProtocolOnly(result)).toBe(true);
  });

  it("resolution result with defer still has no execution fields", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "defer" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(isResolutionResultProtocolOnly(result)).toBe(true);
  });

  it("resolution result has no function-type properties", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "convert" };

    const result = resolveClarificationAnswer(draft, question, answer);

    for (const value of Object.values(result)) {
      expect(typeof value).not.toBe("function");
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Immutability
// ══════════════════════════════════════════════════════════════════════════════

describe("immutability", () => {
  it("does not mutate the original draft", () => {
    const originalGoal = "处理一下";
    const draft = createDraft({ sourceIntentUserGoal: originalGoal });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    resolveClarificationAnswer(draft, question, answer);

    expect(draft.sourceIntentUserGoal).toBe(originalGoal);
    expect(draft.capabilityType).toBe("unknown");
    expect(draft.riskType).toBe("unknown");
    expect(draft.reviewStatus).toBe("needs_clarification");
  });

  it("does not mutate the question", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const originalOptions = question.options.length;
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    resolveClarificationAnswer(draft, question, answer);

    expect(question.options.length).toBe(originalOptions);
    expect(question.category).toBe("missing_action");
  });

  it("does not mutate the answer", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    resolveClarificationAnswer(draft, question, answer);

    expect(answer.selectedOption).toBe("view");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Determinism
// ══════════════════════════════════════════════════════════════════════════════

describe("determinism", () => {
  it("same inputs produce identical results", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result1 = resolveClarificationAnswer(draft, question, answer);
    const result2 = resolveClarificationAnswer(draft, question, answer);

    expect(result1.stillNeedsClarification).toBe(result2.stillNeedsClarification);
    expect(result1.resolvedUserGoal).toBe(result2.resolvedUserGoal);
    expect(result1.confidence).toBe(result2.confidence);
    expect(result1.issues.length).toBe(result2.issues.length);

    // Both should have the same updatedDraft fields
    if (result1.updatedDraft && result2.updatedDraft) {
      expect(result1.updatedDraft.capabilityType).toBe(result2.updatedDraft.capabilityType);
      expect(result1.updatedDraft.riskType).toBe(result2.updatedDraft.riskType);
      expect(result1.updatedDraft.isReadOnly).toBe(result2.updatedDraft.isReadOnly);
    }
  });

  it("different answers produce different results", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();

    const viewResult = resolveClarificationAnswer(draft, question, { selectedOption: "view" });
    const convertResult = resolveClarificationAnswer(draft, question, { selectedOption: "convert" });

    expect(viewResult.updatedDraft!.capabilityType).not.toBe(convertResult.updatedDraft!.capabilityType);
    expect(viewResult.updatedDraft!.riskType).not.toBe(convertResult.updatedDraft!.riskType);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Destructive Intent — Does Not Become Execution Approval
// ══════════════════════════════════════════════════════════════════════════════

describe("destructive intent", () => {
  it("delete action requires confirmation and does not become execution approval", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "delete" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.updatedDraft).not.toBeNull();
    // Still in draft status — not approved for execution
    expect(result.updatedDraft!.reviewStatus).toBe("draft");
    // Requires user confirmation (not auto-execute)
    expect(result.updatedDraft!.requiresUserConfirmation).toBe(true);
    // Risk type is delete (not ignored)
    expect(result.updatedDraft!.riskType).toBe("delete");
  });

  it("result does not contain execution fields like runtimePlan or safeTaskSpec", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "delete" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(isResolutionResultProtocolOnly(result)).toBe(true);
    // Explicitly check execution-related keys are not present
    const resultKeys = Object.keys(result);
    expect(resultKeys).not.toContain("runtimePlan");
    expect(resultKeys).not.toContain("safeTaskSpec");
    expect(resultKeys).not.toContain("mapper");
    expect(resultKeys).not.toContain("execute");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Options Do Not Contain Execution Language
// ══════════════════════════════════════════════════════════════════════════════

describe("options compliance", () => {
  it("all options use preferred labels, not execution labels", () => {
    // Verify all question option templates used in tests
    const allQuestions = [
      createMissingActionQuestion(),
      createMissingOutputTypeQuestion(),
      createMissingInputTypeQuestion(),
      createVagueGoalQuestion(),
    ];

    const forbiddenLabels = ["Run", "Execute", "Install", "Publish", "Deploy", "Auto-fix"];

    for (const question of allQuestions) {
      for (const option of question.options) {
        for (const label of forbiddenLabels) {
          expect(option.label).not.toContain(label);
          expect(option.description).not.toContain(label);
        }
      }
    }
  });

  it("resolution result options are deterministic", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    // The question options are preserved — not modified by resolution
    expect(result.clarificationQuestion).toBe(question);
    expect(result.clarificationQuestion.options[0].label).toBe("View");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// resolvedUserGoal Derivation
// ══════════════════════════════════════════════════════════════════════════════

describe("resolvedUserGoal derivation", () => {
  it("missing_action with view → resolved goal starts with 'View'", () => {
    const draft = createDraft({ sourceIntentUserGoal: "处理一下" });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.resolvedUserGoal).toContain("View");
  });

  it("missing_action with convert → resolved goal starts with 'Convert'", () => {
    const draft = createDraft({ sourceIntentUserGoal: "处理一下" });
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "convert" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.resolvedUserGoal).toContain("Convert");
  });

  it("missing_output_type with PDF and freeText → uses freeText in goal", () => {
    const draft = createDraft({ sourceIntentUserGoal: "转一下" });
    const question = createMissingOutputTypeQuestion();
    const answer: SkillClarificationAnswer = {
      selectedOption: "other",
      freeTextAnswer: "svg",
    };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.resolvedUserGoal).toContain("svg");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Confidence Derivation
// ══════════════════════════════════════════════════════════════════════════════

describe("confidence derivation", () => {
  it("defer answer → low confidence", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "defer" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.confidence).toBe("low");
  });

  it("resolving option → high confidence", () => {
    const draft = createDraft();
    const question = createMissingActionQuestion();
    const answer: SkillClarificationAnswer = { selectedOption: "view" };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.confidence).toBe("high");
  });

  it("free-text answer → high confidence", () => {
    const draft = createDraft();
    const question = createMissingOutputTypeQuestion();
    const answer: SkillClarificationAnswer = {
      selectedOption: "other",
      freeTextAnswer: "webp",
    };

    const result = resolveClarificationAnswer(draft, question, answer);

    expect(result.confidence).toBe("high");
  });
});