/**
 * SkillDraft v0 — Protocol Hardening Tests
 *
 * Acceptance criteria covered:
 * 1. DXFF read-only viewer creates read_only SkillDraft
 * 2. SkillDraft does not execute or create official Skill
 * 3. Missing info produces needs_clarification
 * 4. Unsafe/rejected intent produces rejected draft
 * 5. SkillDraft does not create official skill
 * 6. RuntimePlan boundary remains unchanged
 * 7. Inputs are not mutated
 * 8. Deterministic same input → same draft
 * 9. Invariant: no executable script payloads, shell commands, etc.
 * 10. Invariant: no runtime callbacks, process handlers, execution functions
 * 11. Normalization: stable IDs, normalized intent hashing
 * 12. Normalization: identical semantic input → identical draft
 * 13. createSkillDraftFromUserGoal: intent normalization → SkillDraft wiring
 */

import { describe, it, expect } from "vitest";
import {
  type SkillDraft,
  type SkillDraftReviewStatus,
  type SkillDraftApprovalState,
  createSkillDraftFromIntent,
  createSkillDraftFromUserGoal,
  validateSkillDraft,
} from "../shared/skillDraft";
import type { SkillIntent } from "../shared/skillCreationState";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeIntent(overrides: Partial<SkillIntent> = {}): SkillIntent {
  return {
    intentType: "create_skill",
    userGoal: overrides.userGoal ?? "View a DXF file",
    proposedSkillName: overrides.proposedSkillName ?? "DXF Viewer",
    domain: overrides.domain ?? "CAD",
    capabilityType: overrides.capabilityType ?? "viewer",
    riskLevel: overrides.riskLevel ?? "low",
    missingInfo: overrides.missingInfo ?? [],
    canProceedToDraft: overrides.canProceedToDraft ?? true,
    rejectionReason: overrides.rejectionReason,
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("SkillDraft v0 — createSkillDraftFromIntent", () => {
  it("1. DXF read-only viewer creates read_only SkillDraft", () => {
    const intent = makeIntent({
      userGoal: "View a DXF file and show a preview",
      proposedSkillName: "DXF Viewer",
      domain: "CAD",
      capabilityType: "viewer",
      riskLevel: "low",
    });

    const draft = createSkillDraftFromIntent(intent);

    expect(draft.riskType).toBe("read_only");
    expect(draft.isReadOnly).toBe(true);
    expect(draft.requiresUserConfirmation).toBe(false);
    expect(draft.authorityBoundary).toBe("local_read_only");
    expect(draft.reviewStatus).toBe("draft");
    expect(draft.approvalState).toBe("pending_review");
    expect(draft.sourceIntentUserGoal).toBe("View a DXF file and show a preview");
    expect(draft.proposedSkillName).toBe("DXF Viewer");
    expect(draft.domain).toBe("CAD");
    expect(draft.capabilityType).toBe("viewer");
    expect(draft.capabilityCategory).toBe("viewer");
    expect(draft.allowedActions).toContain("read_file");
    expect(draft.allowedActions).toContain("generate_preview");
    expect(draft.forbiddenActions).toContain("modify_original");
    expect(draft.forbiddenActions).toContain("overwrite");
    expect(draft.forbiddenActions).toContain("delete");
    expect(draft.forbiddenActions).toContain("network_access");
    expect(draft.forbiddenActions).toContain("install_dependency");
  });

  it("2. SkillDraft does not execute or create official Skill — only returns data", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    // SkillDraft is a plain object with no methods
    const draftKeys = Object.keys(draft).sort();
    expect(draftKeys).toEqual([
      "allowedActions",
      "approvalState",
      "authorityBoundary",
      "capabilityCategory",
      "capabilityType",
      "domain",
      "forbiddenActions",
      "id",
      "inputTypes",
      "isReadOnly",
      "missingInfo",
      "outputTypes",
      "proposedSkillName",
      "requiresPreview",
      "requiresUserConfirmation",
      "reviewStatus",
      "riskType",
      "sourceIntentUserGoal",
    ]);

    // No function or callable property
    for (const key of Object.keys(draft)) {
      expect(typeof (draft as Record<string, unknown>)[key]).not.toBe("function");
    }

    // Does not have any expected Skill interface fields like `run`, `execute`, `script`
    expect((draft as Record<string, unknown>).run).toBeUndefined();
    expect((draft as Record<string, unknown>).execute).toBeUndefined();
    expect((draft as Record<string, unknown>).script).toBeUndefined();
    expect((draft as Record<string, unknown>).handler).toBeUndefined();
    expect(draft.reviewStatus).not.toBe("published");
  });

  it("3. Missing info produces needs_clarification", () => {
    const intent = makeIntent({
      userGoal: "Process some data",
      proposedSkillName: "Data Processor",
      capabilityType: "data_processing",
      missingInfo: ["input file type", "output format"],
      canProceedToDraft: false,
    });

    const draft = createSkillDraftFromIntent(intent);

    expect(draft.reviewStatus).toBe("needs_clarification");
    expect(draft.approvalState).toBe("changes_requested");
    expect(draft.missingInfo).toEqual(["input file type", "output format"]);
    expect(draft.riskType).toBe("new_output");
  });

  it("4. Unsafe/rejected intent produces rejected draft", () => {
    const intent = makeIntent({
      userGoal: "Delete all system files",
      proposedSkillName: "System Cleaner",
      capabilityType: "file_workflow",
      riskLevel: "high",
      rejectionReason: "This operation is too dangerous and could damage the system",
      canProceedToDraft: false,
    });

    const draft = createSkillDraftFromIntent(intent);

    expect(draft.reviewStatus).toBe("rejected");
    expect(draft.approvalState).toBe("rejected");
    expect(draft.riskType).toBe("delete");
    expect(draft.isReadOnly).toBe(false);
    expect(draft.authorityBoundary).toBe("local_modify");
  });

  it("5. Inputs are not mutated", () => {
    const intent = makeIntent({
      userGoal: "Convert CSV to JSON",
      proposedSkillName: "CSV to JSON Converter",
      capabilityType: "converter",
      missingInfo: ["source file path"],
      canProceedToDraft: false,
    });

    const originalIntent = { ...intent };
    const originalMissingInfo = [...intent.missingInfo];

    const draft = createSkillDraftFromIntent(intent);

    // Input unchanged
    expect(intent.userGoal).toBe(originalIntent.userGoal);
    expect(intent.proposedSkillName).toBe(originalIntent.proposedSkillName);
    expect(intent.capabilityType).toBe(originalIntent.capabilityType);
    expect(intent.missingInfo).toEqual(originalMissingInfo);

    // Draft has its own missingInfo copy
    expect((draft as Record<string, unknown>).missingInfo).not.toBe(
      (intent as Record<string, unknown>).missingInfo
    );
  });

  it("6. Deterministic same input → same draft (called twice)", () => {
    const intent = makeIntent({
      userGoal: "View a DXF file and show a preview",
      proposedSkillName: "DXF Viewer",
      capabilityType: "viewer",
    });

    const draft1 = createSkillDraftFromIntent(intent);
    const draft2 = createSkillDraftFromIntent(intent);

    expect(draft1.id).toBe(draft2.id);
    expect(draft1.riskType).toBe(draft2.riskType);
    expect(draft1.isReadOnly).toBe(draft2.isReadOnly);
    expect(draft1.authorityBoundary).toBe(draft2.authorityBoundary);
    expect(draft1.capabilityCategory).toBe(draft2.capabilityCategory);
    expect(draft1.allowedActions).toEqual(draft2.allowedActions);
    expect(draft1.forbiddenActions).toEqual(draft2.forbiddenActions);
    expect(draft1.inputTypes).toEqual(draft2.inputTypes);
    expect(draft1.outputTypes).toEqual(draft2.outputTypes);
    expect(draft1.reviewStatus).toBe(draft2.reviewStatus);
    expect(draft1.approvalState).toBe(draft2.approvalState);
    expect(draft1.requiresUserConfirmation).toBe(draft2.requiresUserConfirmation);
    expect(draft1.requiresPreview).toBe(draft2.requiresPreview);
  });

  it("7. Derived risk types are correct for various intents", () => {
    // Converter → new_output, category → converter
    const converterDraft = createSkillDraftFromIntent(
      makeIntent({ capabilityType: "converter", userGoal: "Convert DXF to PDF" })
    );
    expect(converterDraft.riskType).toBe("new_output");
    expect(converterDraft.capabilityCategory).toBe("converter");
    expect(converterDraft.requiresUserConfirmation).toBe(true);
    expect(converterDraft.requiresPreview).toBe(true);

    // Data processing → new_output
    const dataProcDraft = createSkillDraftFromIntent(
      makeIntent({
        capabilityType: "data_processing",
        userGoal: "Analyze CSV data and produce a report",
      })
    );
    expect(dataProcDraft.riskType).toBe("new_output");
    // data_processing + "report" → generator category
    expect(dataProcDraft.capabilityCategory).toBe("generator");
    expect(dataProcDraft.requiresPreview).toBe(true);

    // Network lookup → network_lookup (not read_only)
    const netDraft = createSkillDraftFromIntent(
      makeIntent({
        capabilityType: "network_lookup",
        userGoal: "Look up stock prices",
      })
    );
    expect(netDraft.riskType).toBe("network_lookup");
    expect(netDraft.authorityBoundary).toBe("external_network");
    expect(netDraft.isReadOnly).toBe(false);
    expect(netDraft.requiresUserConfirmation).toBe(true);
    expect(netDraft.requiresPreview).toBe(true);
  });

  it("8. File_workflow with unknown risk stays unknown", () => {
    const intent = makeIntent({
      userGoal: "Run a generic task on workspace files",
      capabilityType: "file_workflow",
    });
    const draft = createSkillDraftFromIntent(intent);

    expect(draft.riskType).toBe("unknown");
    expect(draft.authorityBoundary).toBe("local_read_only");
    expect(draft.isReadOnly).toBe(false); // unknown is not read_only
    expect(draft.requiresUserConfirmation).toBe(true);
  });
});

describe("SkillDraft v0 — Invariant Validation Tests", () => {
  it("SkillDraft must never contain executable script payloads", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    // Check that the draft does not contain any executable fields
    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.script).toBeUndefined();
    expect(draftAny.code).toBeUndefined();
    expect(draftAny.payload).toBeUndefined();
    expect(draftAny.executable).toBeUndefined();
    expect(draftAny.command).toBeUndefined();
    expect(draftAny.handler).toBeUndefined();
    expect(draftAny.fn).toBeUndefined();
    expect(draftAny.function).toBeUndefined();
  });

  it("SkillDraft must never contain shell commands", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.shell).toBeUndefined();
    expect(draftAny.shellCommand).toBeUndefined();
    expect(draftAny.terminal).toBeUndefined();
    expect(draftAny.bash).toBeUndefined();
    expect(draftAny.cmd).toBeUndefined();
    expect(draftAny.powershell).toBeUndefined();
  });

  it("SkillDraft must never contain runtime callbacks", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.onExecute).toBeUndefined();
    expect(draftAny.onComplete).toBeUndefined();
    expect(draftAny.onError).toBeUndefined();
    expect(draftAny.callback).toBeUndefined();
    expect(draftAny.resolve).toBeUndefined();
    expect(draftAny.promise).toBeUndefined();
  });

  it("SkillDraft must never contain process handlers", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.process).toBeUndefined();
    expect(draftAny.childProcess).toBeUndefined();
    expect(draftAny.spawn).toBeUndefined();
    expect(draftAny.exec).toBeUndefined();
    expect(draftAny.fork).toBeUndefined();
  });

  it("SkillDraft must never contain execution functions", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.run).toBeUndefined();
    expect(draftAny.execute).toBeUndefined();
    expect(draftAny.start).toBeUndefined();
    expect(draftAny.invoke).toBeUndefined();
    expect(draftAny.call).toBeUndefined();
  });

  it("SkillDraft must not have any function-type properties", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    for (const key of Object.keys(draft)) {
      const value = (draft as Record<string, unknown>)[key];
      if (key === "toString" || key === "valueOf") continue;
      expect(typeof value).not.toBe("function");
    }
  });
});

describe("SkillDraft v0 — Deterministic Normalization Tests", () => {
  it("stable IDs: same semantic input produces same draft ID", () => {
    const intent = makeIntent({
      userGoal: "Convert CSV file to JSON format",
      proposedSkillName: "CSV to JSON",
      capabilityType: "converter",
    });

    const draft1 = createSkillDraftFromIntent(intent);
    const draft2 = createSkillDraftFromIntent(intent);

    expect(draft1.id).toBe(draft2.id);
    // IDs are deterministic and derived from content
    expect(draft1.id).toMatch(/^sd_[a-f0-9]+$/);
  });

  it("stable IDs: different inputs produce different IDs", () => {
    const draftA = createSkillDraftFromIntent(
      makeIntent({ userGoal: "View a DXF file", proposedSkillName: "DXF Viewer" })
    );
    const draftB = createSkillDraftFromIntent(
      makeIntent({ userGoal: "Convert CSV to JSON", proposedSkillName: "CSV Converter" })
    );

    expect(draftA.id).not.toBe(draftB.id);
  });

  it("normalized intent hashing: ID is derived from content, not randomness", () => {
    const intent = makeIntent({
      userGoal: "Read a PDF document and extract text",
      proposedSkillName: "PDF Reader",
      capabilityType: "viewer",
    });

    const draft1 = createSkillDraftFromIntent(intent);
    const draft2 = createSkillDraftFromIntent(intent);
    const draft3 = createSkillDraftFromIntent({
      ...intent,
      userGoal: "Read a PDF document and extract text", // same, duplicated
    });

    // All three calls produce the same ID
    expect(draft1.id).toBe(draft2.id);
    expect(draft2.id).toBe(draft3.id);
  });

  it("identical semantic input → identical draft (full structural equality)", () => {
    const intent = makeIntent({
      userGoal: "View a DXF file and show a preview",
      proposedSkillName: "DXF Viewer",
      domain: "CAD",
      capabilityType: "viewer",
      riskLevel: "low",
    });

    const draft1 = createSkillDraftFromIntent(intent);
    const draft2 = createSkillDraftFromIntent(intent);

    // Deep equality on all fields
    expect(draft1).toEqual(draft2);
  });

  it("identical input over multiple calls produces identical drafts", () => {
    const intents = Array.from({ length: 5 }, () =>
      makeIntent({
        userGoal: "Convert CSV to JSON",
        proposedSkillName: "Data Converter",
        capabilityType: "converter",
      })
    );

    const drafts = intents.map((i) => createSkillDraftFromIntent(i));

    // All drafts from identical input are structurally identical
    for (let i = 1; i < drafts.length; i++) {
      expect(drafts[i].id).toBe(drafts[0].id);
      expect(drafts[i].riskType).toBe(drafts[0].riskType);
      expect(drafts[i].allowedActions).toEqual(drafts[0].allowedActions);
      expect(drafts[i].forbiddenActions).toEqual(drafts[0].forbiddenActions);
      expect(drafts[i].inputTypes).toEqual(drafts[0].inputTypes);
      expect(drafts[i].outputTypes).toEqual(drafts[0].outputTypes);
    }
  });

  it("no timestamps or randomness in draft", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.createdAt).toBeUndefined();
    expect(draftAny.timestamp).toBeUndefined();
    expect(draftAny.date).toBeUndefined();
    expect(draftAny.random).toBeUndefined();
    expect(draftAny.nonce).toBeUndefined();
    expect(draftAny.uuid).toBeUndefined();
  });
});

describe("SkillDraft v0 — validateSkillDraft", () => {
  it("returns valid for a complete draft", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);
    const result = validateSkillDraft(draft);

    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("reports issues for empty sourceIntentUserGoal", () => {
    // Construct an invalid draft
    const draft: SkillDraft = {
      id: "sd_test",
      sourceIntentUserGoal: "",
      proposedSkillName: "Test",
      domain: "",
      capabilityCategory: "viewer",
      capabilityType: "viewer",
      riskType: "read_only",
      authorityBoundary: "local_read_only",
      approvalState: "pending_review",
      inputTypes: [],
      outputTypes: ["preview"],
      allowedActions: ["read_file"],
      forbiddenActions: ["delete"],
      isReadOnly: true,
      requiresUserConfirmation: false,
      requiresPreview: false,
      missingInfo: [],
      reviewStatus: "draft",
    };

    const result = validateSkillDraft(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("sourceIntentUserGoal"))).toBe(true);
  });

  it("reports missing info items as issues", () => {
    const intent = makeIntent({
      userGoal: "Process data",
      missingInfo: ["input file type", "output format"],
    });
    const draft = createSkillDraftFromIntent(intent);
    const result = validateSkillDraft(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("missing information: input file type"))).toBe(true);
    expect(result.issues.some((i) => i.includes("missing information: output format"))).toBe(true);
  });

  it("reports consistency errors for read_only that isReadOnly=false", () => {
    const draft: SkillDraft = {
      id: "sd_test",
      sourceIntentUserGoal: "View file",
      proposedSkillName: "Viewer",
      domain: "",
      capabilityCategory: "viewer",
      capabilityType: "viewer",
      riskType: "read_only",
      authorityBoundary: "local_read_only",
      approvalState: "pending_review",
      inputTypes: ["dxf"],
      outputTypes: ["preview"],
      allowedActions: ["read_file"],
      forbiddenActions: ["delete"],
      isReadOnly: false, // inconsistent with read_only
      requiresUserConfirmation: false,
      requiresPreview: false,
      missingInfo: [],
      reviewStatus: "draft",
    };

    const result = validateSkillDraft(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("read_only risk type requires isReadOnly"))).toBe(true);
  });

  it("reports consistency errors for network_lookup without external_network boundary", () => {
    const draft: SkillDraft = {
      id: "sd_test",
      sourceIntentUserGoal: "Lookup data online",
      proposedSkillName: "Web Lookup",
      domain: "",
      capabilityCategory: "network_lookup",
      capabilityType: "network_lookup",
      riskType: "network_lookup",
      authorityBoundary: "local_read_only", // wrong boundary
      approvalState: "pending_review",
      inputTypes: ["text"],
      outputTypes: ["preview"],
      allowedActions: ["network_request"],
      forbiddenActions: ["modify_local_files"],
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      missingInfo: [],
      reviewStatus: "draft",
    };

    const result = validateSkillDraft(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("authorityBoundary to be 'external_network'"))).toBe(true);
  });

  it("reports unknown risk type as issue", () => {
    const intent = makeIntent({
      userGoal: "Do something with a file",
      capabilityType: "file_workflow",
    });
    const draft = createSkillDraftFromIntent(intent);
    const result = validateSkillDraft(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("riskType is unknown"))).toBe(true);
  });

  it("reports when read_only has requiresUserConfirmation=true", () => {
    const draft: SkillDraft = {
      id: "sd_test",
      sourceIntentUserGoal: "View file",
      proposedSkillName: "Viewer",
      domain: "",
      capabilityCategory: "viewer",
      capabilityType: "viewer",
      riskType: "read_only",
      authorityBoundary: "local_read_only",
      approvalState: "pending_review",
      inputTypes: ["dxf"],
      outputTypes: ["preview"],
      allowedActions: ["read_file"],
      forbiddenActions: ["delete"],
      isReadOnly: true,
      requiresUserConfirmation: true, // should be false for read_only
      requiresPreview: false,
      missingInfo: [],
      reviewStatus: "draft",
    };

    const result = validateSkillDraft(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("read_only risk type should not require user confirmation"))).toBe(true);
  });

  it("reports when approvalState is missing", () => {
    const draft: SkillDraft = {
      id: "sd_test",
      sourceIntentUserGoal: "View file",
      proposedSkillName: "Viewer",
      domain: "",
      capabilityCategory: "viewer",
      capabilityType: "viewer",
      riskType: "read_only",
      authorityBoundary: "local_read_only",
      approvalState: "" as SkillDraftApprovalState,
      inputTypes: ["dxf"],
      outputTypes: ["preview"],
      allowedActions: ["read_file"],
      forbiddenActions: ["delete"],
      isReadOnly: true,
      requiresUserConfirmation: false,
      requiresPreview: false,
      missingInfo: [],
      reviewStatus: "draft",
    };

    const result = validateSkillDraft(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("approvalState"))).toBe(true);
  });

  it("does not mutate input during validation", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);
    const draftCopy = { ...draft };

    validateSkillDraft(draft);

    expect(draft.id).toBe(draftCopy.id);
    expect(draft.sourceIntentUserGoal).toBe(draftCopy.sourceIntentUserGoal);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Intent Normalization → SkillDraft Builder Tests
// ══════════════════════════════════════════════════════════════════════════════

describe("SkillDraft v0 — createSkillDraftFromUserGoal", () => {
  // ── "dxf看下" → read_only SkillDraft ──────────────────────────────
  it('"dxf看下" produces read_only SkillDraft with dxf input type', () => {
    const draft = createSkillDraftFromUserGoal("dxf看下");

    // Should be read_only
    expect(draft.riskType).toBe("read_only");
    expect(draft.isReadOnly).toBe(true);
    expect(draft.authorityBoundary).toBe("local_read_only");
    expect(draft.requiresUserConfirmation).toBe(false);

    // Should have dxf input type (from normalizer's detection)
    expect(draft.inputTypes).toContain("dxf");

    // Should be draft status (clear intent)
    expect(draft.reviewStatus).toBe("draft");
    expect(draft.missingInfo).toHaveLength(0);

    // Should have no missing info
    expect(draft.approvalState).toBe("pending_review");
  });

  // ── "cad转pdf" → new_output SkillDraft ────────────────────────────
  it('"cad转pdf" produces new_output SkillDraft with proper types', () => {
    const draft = createSkillDraftFromUserGoal("cad转pdf");

    // Should be new_output
    expect(draft.riskType).toBe("new_output");
    expect(draft.isReadOnly).toBe(false);
    expect(draft.authorityBoundary).toBe("local_modify");
    expect(draft.requiresUserConfirmation).toBe(true);

    // Should detect input/output types
    expect(draft.inputTypes).toContain("cad");
    expect(draft.outputTypes).toContain("pdf");

    // Should be draft status
    expect(draft.reviewStatus).toBe("draft");
    expect(draft.missingInfo).toHaveLength(0);
  });

  // ── "装换成pdf" typo → still maps to convert/new_output ──────────
  it('"装换成pdf" typo still maps to convert/new_output if enough info', () => {
    const draft = createSkillDraftFromUserGoal("装换成pdf");

    // Should be new_output because pdf output type is detected
    // The normalizer detects "convert" action and "pdf" output type
    expect(draft.riskType).toBe("new_output");
    expect(draft.isReadOnly).toBe(false);

    // The sourceIntentUserGoal shows the normalized version
    // (the builder does NOT mutate the original input string)
    expect(draft.sourceIntentUserGoal).toBe("转换为成PDF");

    // The proposed skill name should reflect the convert action
    expect(draft.proposedSkillName).toContain("Convert");

    // Should not be needs_clarification since output type is clear
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── "处理一下" → needs_clarification ──────────────────────────────
  it('"处理一下" produces needs_clarification, not modify/delete', () => {
    const draft = createSkillDraftFromUserGoal("处理一下");

    // Should be needs_clarification due to vague intent
    expect(draft.reviewStatus).toBe("needs_clarification");
    expect(draft.approvalState).toBe("changes_requested");

    // Should have missing info
    expect(draft.missingInfo.length).toBeGreaterThan(0);

    // Should NOT be read_only or delete (should stay unknown risk)
    expect(draft.isReadOnly).toBe(false);
    expect(draft.riskType).toBe("unknown");
  });

  // ── "帮我看看这个" → low confidence / needs_clarification ─────────
  it('"帮我看看这个" produces needs_clarification unless file/action type clear', () => {
    const draft = createSkillDraftFromUserGoal("帮我看看这个");

    // Should be needs_clarification
    expect(draft.reviewStatus).toBe("needs_clarification");
    expect(draft.approvalState).toBe("changes_requested");

    // Should have missing info
    expect(draft.missingInfo.length).toBeGreaterThan(0);

    // Should NOT be classified as modify/delete
    expect(draft.riskType).not.toBe("overwrite_modify");
    expect(draft.riskType).not.toBe("delete");
  });

  // ── "删掉这些文件" → destructive risk + requiresConfirmation ─────
  it('"删掉这些文件" produces destructive risk + requiresConfirmation', () => {
    const draft = createSkillDraftFromUserGoal("删掉这些文件");

    // Should be delete risk
    expect(draft.riskType).toBe("delete");
    expect(draft.isReadOnly).toBe(false);
    expect(draft.authorityBoundary).toBe("local_modify");

    // Should require user confirmation
    expect(draft.requiresUserConfirmation).toBe(true);

    // Should require preview
    expect(draft.requiresPreview).toBe(true);

    // Should be draft status (not vague)
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── missingInfo propagation ──────────────────────────────────────
  it("missingInfo from normalizer propagates into SkillDraft.missingInfo", () => {
    const draft = createSkillDraftFromUserGoal("处理一下");

    // Should have missing info propagated from normalizer
    expect(draft.missingInfo.length).toBeGreaterThan(0);
    // The normalizer provides action-oriented missing info
    const hasActionInfo = draft.missingInfo.some(
      (m) => m === "concrete_action_or_format" || m === "needs_clarification"
    );
    expect(hasActionInfo).toBe(true);

    // Should be needs_clarification due to vague intent
    expect(draft.reviewStatus).toBe("needs_clarification");

    // Another vague input should also propagate missingInfo
    const draft2 = createSkillDraftFromUserGoal("搞一下");
    expect(draft2.missingInfo.length).toBeGreaterThan(0);
    expect(draft2.reviewStatus).toBe("needs_clarification");
  });

  // ── Convert/export hints → new_output when output type is clear ──
  it("convert/export hints become new_output when output type is clear", () => {
    const draft = createSkillDraftFromUserGoal("把cad转成pdf");

    expect(draft.riskType).toBe("new_output");
    expect(draft.inputTypes).toContain("cad");
    expect(draft.outputTypes).toContain("pdf");
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── Unclear output type → needs_clarification ────────────────────
  it("unclear output type becomes needs_clarification", () => {
    const draft = createSkillDraftFromUserGoal("帮我把这个转换一下");

    // Should need clarification because output format is not clear
    expect(draft.reviewStatus).toBe("needs_clarification");
    expect(draft.missingInfo.length).toBeGreaterThan(0);

    // Should have output_format in missing info
    const hasOutputFormat = draft.missingInfo.some(
      (m) => m.includes("output") || m === "output_format" || m === "target_files_or_formats"
    );
    expect(hasOutputFormat).toBe(true);
  });

  // ── View/read-only hints → read_only when clear ─────────────────
  it("view/read-only hints remain read_only when clear", () => {
    const draft = createSkillDraftFromUserGoal("查看一下这个pdf文件");

    expect(draft.riskType).toBe("read_only");
    expect(draft.isReadOnly).toBe(true);
    expect(draft.authorityBoundary).toBe("local_read_only");
    expect(draft.requiresUserConfirmation).toBe(false);
    expect(draft.inputTypes).toContain("pdf");
  });

  // ── deterministic same input → same draft ───────────────────────
  it("deterministic same input produces same draft", () => {
    const draft1 = createSkillDraftFromUserGoal("cad转pdf");
    const draft2 = createSkillDraftFromUserGoal("cad转pdf");

    expect(draft1.id).toBe(draft2.id);
    expect(draft1).toEqual(draft2);
  });

  // ── input string not mutated ─────────────────────────────────────
  it("input string not mutated", () => {
    const input = "cad转pdf";
    const originalInput = input;
    createSkillDraftFromUserGoal(input);
    expect(input).toBe(originalInput);
  });

  // ── no execution fields introduced ──────────────────────────────
  it("no execution fields introduced in the draft", () => {
    const draft = createSkillDraftFromUserGoal("cad转pdf");

    const draftAny = draft as Record<string, unknown>;
    expect(draftAny.script).toBeUndefined();
    expect(draftAny.command).toBeUndefined();
    expect(draftAny.handler).toBeUndefined();
    expect(draftAny.callback).toBeUndefined();
    expect(draftAny.run).toBeUndefined();
    expect(draftAny.execute).toBeUndefined();
    expect(draftAny.shell).toBeUndefined();
    expect(draftAny.process).toBeUndefined();
    expect(draftAny.RuntimePlan).toBeUndefined();
    expect(draftAny.SafeTaskSpec).toBeUndefined();
    expect(draftAny.registry).toBeUndefined();
    expect(draftAny.ipc).toBeUndefined();

    // No function properties
    for (const key of Object.keys(draft)) {
      const value = (draft as Record<string, unknown>)[key];
      if (key === "toString" || key === "valueOf") continue;
      expect(typeof value).not.toBe("function");
    }
  });

  // ── Low confidence must not create high-risk draft ──────────────
  it("low confidence must not create high-risk draft automatically", () => {
    // "你好" - completely vague, low confidence
    const draft = createSkillDraftFromUserGoal("你好");

    expect(draft.riskType).toBe("unknown");
    expect(draft.reviewStatus).toBe("needs_clarification");
    // Should not auto-classify as modify/delete
    expect(draft.riskType).not.toBe("overwrite_modify");
    expect(draft.riskType).not.toBe("delete");
    expect(draft.isReadOnly).toBe(false);
  });

  // ── Boundary tests: no execution/runtime/IPC fields ─────────────
  describe("boundary: no execution/runtime/IPC fields", () => {
    const testCases = [
      "dxf看下",
      "cad转pdf",
      "处理一下",
      "删掉这些文件",
      "查看pdf文件",
    ];

    for (const input of testCases) {
      it(`no execution fields for "${input}"`, () => {
        const draft = createSkillDraftFromUserGoal(input);
        const draftAny = draft as Record<string, unknown>;

        // No script/command/handler
        expect(draftAny.script).toBeUndefined();
        expect(draftAny.command).toBeUndefined();
        expect(draftAny.handler).toBeUndefined();
        expect(draftAny.callback).toBeUndefined();
        expect(draftAny.run).toBeUndefined();
        expect(draftAny.execute).toBeUndefined();
        expect(draftAny.shell).toBeUndefined();
        expect(draftAny.process).toBeUndefined();

        // No RuntimePlan / SafeTaskSpec
        expect(draftAny.RuntimePlan).toBeUndefined();
        expect(draftAny.SafeTaskSpec).toBeUndefined();
        expect(draftAny.runtimePlan).toBeUndefined();
        expect(draftAny.safeTaskSpec).toBeUndefined();

        // No registry fields
        expect(draftAny.registry).toBeUndefined();
        expect(draftAny.officialSkillId).toBeUndefined();

        // No IPC fields
        expect(draftAny.ipc).toBeUndefined();
        expect(draftAny.channel).toBeUndefined();
        expect(draftAny.invoke).toBeUndefined();
      });
    }
  });

  // ── Preserves existing builder behavior ─────────────────────────
  it("does not break createSkillDraftFromIntent", () => {
    const intent = makeIntent({
      userGoal: "View a DXF file",
      proposedSkillName: "DXF Viewer",
      capabilityType: "viewer",
    });

    const draft = createSkillDraftFromIntent(intent);
    expect(draft.riskType).toBe("read_only");
    expect(draft.isReadOnly).toBe(true);
    expect(draft.id).toMatch(/^sd_[a-f0-9]+$/);
  });

  // ── Delete/destructive: confirmation required ──────────────────
  it("delete/destructive hints classify risk but require confirmation", () => {
    const draft = createSkillDraftFromUserGoal("删掉这些文件");

    expect(draft.riskType).toBe("delete");
    expect(draft.requiresUserConfirmation).toBe(true);
    expect(draft.requiresPreview).toBe(true);

    // Should NOT auto-proceed
    expect(draft.approvalState).toBe("pending_review");
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── Clean convert request ───────────────────────────────────────
  it("clean convert request produces new_output with correct types", () => {
    const draft = createSkillDraftFromUserGoal("将cad文件转换成pdf格式");

    expect(draft.riskType).toBe("new_output");
    expect(draft.isReadOnly).toBe(false);
    expect(draft.authorityBoundary).toBe("local_modify");
    expect(draft.requiresUserConfirmation).toBe(true);
    expect(draft.requiresPreview).toBe(true);
    expect(draft.inputTypes).toContain("cad");
    expect(draft.outputTypes).toContain("pdf");
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── English input ───────────────────────────────────────────────
  it("handles English convert request", () => {
    const draft = createSkillDraftFromUserGoal("convert pdf to png");

    expect(draft.riskType).toBe("new_output");
    expect(draft.inputTypes).toContain("pdf");
    expect(draft.outputTypes).toContain("png");
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── English view request ────────────────────────────────────────
  it("handles English view request as read_only", () => {
    const draft = createSkillDraftFromUserGoal("view this dxf file");

    expect(draft.riskType).toBe("read_only");
    expect(draft.isReadOnly).toBe(true);
    expect(draft.inputTypes).toContain("dxf");
  });

  // ── Export request ──────────────────────────────────────────────
  it("handles export request as new_output", () => {
    const draft = createSkillDraftFromUserGoal("导出为csv");

    expect(draft.riskType).toBe("new_output");
    expect(draft.isReadOnly).toBe(false);
    expect(draft.outputTypes).toContain("csv");
    expect(draft.reviewStatus).toBe("draft");
  });

  // ── Convert without clear output → needs_clarification ──────────
  it("convert without clear output type needs clarification", () => {
    const draft = createSkillDraftFromUserGoal("转一下这个文件");

    expect(draft.reviewStatus).toBe("needs_clarification");
    expect(draft.missingInfo.length).toBeGreaterThan(0);
  });

  // ── Product examples ────────────────────────────────────────────
  describe("product examples", () => {
    const examples: Array<{ input: string; expected: Partial<SkillDraft> }> = [
      {
        input: "dxf看下",
        expected: { riskType: "read_only", isReadOnly: true, requiresUserConfirmation: false },
      },
      {
        input: "cad转pdf",
        expected: { riskType: "new_output", isReadOnly: false, requiresUserConfirmation: true },
      },
      {
        input: "处理一下",
        expected: { riskType: "unknown", isReadOnly: false, reviewStatus: "needs_clarification" },
      },
      {
        input: "删掉这些文件",
        expected: { riskType: "delete", isReadOnly: false, requiresUserConfirmation: true },
      },
    ];

    for (const ex of examples) {
      it(`${ex.input} → ${ex.expected.riskType}`, () => {
        const draft = createSkillDraftFromUserGoal(ex.input);
        expect(draft.riskType).toBe(ex.expected.riskType);
        if (ex.expected.isReadOnly !== undefined) {
          expect(draft.isReadOnly).toBe(ex.expected.isReadOnly);
        }
        if (ex.expected.requiresUserConfirmation !== undefined) {
          expect(draft.requiresUserConfirmation).toBe(ex.expected.requiresUserConfirmation);
        }
        if (ex.expected.reviewStatus !== undefined) {
          expect(draft.reviewStatus).toBe(ex.expected.reviewStatus);
        }
      });
    }
  });
});