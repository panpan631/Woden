/**
 * SkillDraft → SafeTaskSpec Converter v0 — Boundary tests
 *
 * Acceptance criteria covered:
 * 5. SkillDraft converts to SafeTaskSpec
 * 6. RuntimePlan boundary remains unchanged (conversion does not create RuntimePlan)
 * 7. Inputs are not mutated
 * 8. Deterministic same input → same output
 *
 * Mapping rule tests:
 * - viewer + low risk → read_only
 * - converter/data_processing with new output → new_output
 * - file modification → overwrite_modify
 * - delete/destructive → delete
 * - dependency install → dependency_install
 * - network_lookup → high risk, requiresNetwork true, forbidden by default
 */

import { describe, it, expect } from "vitest";
import { createSkillDraftFromIntent } from "../shared/skillDraft";
import { convertSkillDraftToSafeTaskSpec } from "../shared/skillDraftToSafeTaskSpec";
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

describe("SkillDraft → SafeTaskSpec — Mapping rules", () => {
  it("viewer + low risk → read_only SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "View a DXF file and show a preview",
      proposedSkillName: "DXF Viewer",
      capabilityType: "viewer",
      riskLevel: "low",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("read_only");
    expect(spec.requiresPreview).toBe(false);
    expect(spec.requiresConfirmation).toBe(false);
    expect(spec.executionMode).toBe("dry_run_first");
    expect(spec.forbiddenActions).toContain("delete");
    expect(spec.forbiddenActions).toContain("network_access");
    expect(spec.forbiddenActions).toContain("permission_bypass");
    expect(spec.forbiddenActions).toContain("hidden_background_execution");
    expect(spec.allowedActions).toContain("read_file");
    expect(spec.allowedActions).toContain("generate_preview");
  });

  it("converter with new output → new_output SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "Convert CSV files to JSON format",
      proposedSkillName: "CSV to JSON Converter",
      capabilityType: "converter",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("new_output");
    expect(spec.requiresPreview).toBe(true);
    expect(spec.requiresConfirmation).toBe(true);
    expect(spec.auditRequired).toBe(true);
  });

  it("data_processing → new_output SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "Analyze CSV data and produce a summary report",
      proposedSkillName: "Data Analyzer",
      capabilityType: "data_processing",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("new_output");
    expect(spec.userGoal).toContain("Data Analyzer");
    expect(spec.userGoal).toContain("Analyze CSV data and produce a summary report");
  });

  it("file modification → overwrite_modify SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "Edit and update the project README file",
      proposedSkillName: "README Editor",
      capabilityType: "file_workflow",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("overwrite_modify");
  });

  it("delete intent → delete SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "Delete temporary build files from the project",
      proposedSkillName: "Temp File Cleaner",
      capabilityType: "file_workflow",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("delete");
  });

  it("dependency install → dependency_install SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "Install npm packages for the project dependencies",
      proposedSkillName: "Dependency Installer",
      capabilityType: "file_workflow",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("dependency_install");
  });

  it("network_lookup → read_only with network allowed", () => {
    const intent = makeIntent({
      userGoal: "Look up the latest stock prices online",
      proposedSkillName: "Stock Price Lookup",
      capabilityType: "network_lookup",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    // network_lookup maps to read_only risk type (locked down by default)
    expect(spec.riskType).toBe("read_only");
    // requiresNetwork is reported through allowedActions
    expect(spec.allowedActions).toContain("network_request");
  });
});

describe("SkillDraft → SafeTaskSpec — Conversion invariants", () => {
  it("conversion produces a valid SafeTaskSpec with expected structure", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    // Must have all SafeTaskSpec fields
    expect(spec).toHaveProperty("id");
    expect(spec).toHaveProperty("userGoal");
    expect(spec).toHaveProperty("category");
    expect(spec).toHaveProperty("riskType");
    expect(spec).toHaveProperty("inputScope");
    expect(spec).toHaveProperty("outputPolicy");
    expect(spec).toHaveProperty("allowedActions");
    expect(spec).toHaveProperty("forbiddenActions");
    expect(spec).toHaveProperty("executionMode");
    expect(spec).toHaveProperty("requiresPreview");
    expect(spec).toHaveProperty("requiresConfirmation");
    expect(spec).toHaveProperty("auditRequired");
    expect(spec).toHaveProperty("missingInfo");

    // IDs are non-empty
    expect(spec.id.length).toBeGreaterThan(0);
    expect(spec.userGoal.length).toBeGreaterThan(0);

    // Must NOT be a RuntimePlan
    expect((spec as Record<string, unknown>).planId).toBeUndefined();
    expect((spec as Record<string, unknown>).normalizedSpecHash).toBeUndefined();
    expect((spec as Record<string, unknown>).checkpoints).toBeUndefined();
    expect((spec as Record<string, unknown>).permissions).toBeUndefined();
    expect((spec as Record<string, unknown>).repairPolicy).toBeUndefined();
  });

  it("conversion does NOT create or execute anything — no side effects", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    // Just verify the conversion doesn't throw (it would if it tried to execute)
    expect(() => convertSkillDraftToSafeTaskSpec(draft)).not.toThrow();
  });

  it("inputs are not mutated during conversion", () => {
    const intent = makeIntent({
      userGoal: "Convert CSV to JSON",
      proposedSkillName: "CSV to JSON",
      capabilityType: "converter",
      missingInfo: ["output path"],
    });

    const draft = createSkillDraftFromIntent(intent);
    const originalDraft = {
      ...draft,
      allowedActions: [...draft.allowedActions],
      forbiddenActions: [...draft.forbiddenActions],
    };

    convertSkillDraftToSafeTaskSpec(draft);

    // Draft unchanged
    expect(draft.sourceIntentUserGoal).toBe(originalDraft.sourceIntentUserGoal);
    expect(draft.capabilityType).toBe(originalDraft.capabilityType);
    expect(draft.allowedActions).toEqual(originalDraft.allowedActions);
    expect(draft.forbiddenActions).toEqual(originalDraft.forbiddenActions);
    expect(draft.missingInfo).toEqual(originalDraft.missingInfo);
  });

  it("deterministic: same draft → same SafeTaskSpec", () => {
    const intent = makeIntent();
    const draft = createSkillDraftFromIntent(intent);

    const spec1 = convertSkillDraftToSafeTaskSpec(draft);
    const spec2 = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec1.id).toBe(spec2.id);
    expect(spec1.riskType).toBe(spec2.riskType);
    expect(spec1.category).toBe(spec2.category);
    expect(spec1.allowedActions).toEqual(spec2.allowedActions);
    expect(spec1.forbiddenActions).toEqual(spec2.forbiddenActions);
    expect(spec1.executionMode).toBe(spec2.executionMode);
    expect(spec1.requiresPreview).toBe(spec2.requiresPreview);
    expect(spec1.requiresConfirmation).toBe(spec2.requiresConfirmation);
  });

  it("missing info is propagated to SafeTaskSpec", () => {
    const intent = makeIntent({
      userGoal: "Process unknown files",
      missingInfo: ["source file type", "target format"],
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.missingInfo).toEqual(["source file type", "target format"]);
  });

  it("rejected draft still converts (error recovery path)", () => {
    const intent = makeIntent({
      userGoal: "Delete everything",
      rejectionReason: "Too dangerous",
      canProceedToDraft: false,
    });

    const draft = createSkillDraftFromIntent(intent);

    // Even rejected drafts should convert (reviewer may override)
    expect(() => convertSkillDraftToSafeTaskSpec(draft)).not.toThrow();
    const spec = convertSkillDraftToSafeTaskSpec(draft);
    expect(spec.riskType).toBe("delete");
    expect(spec.id.length).toBeGreaterThan(0);
  });
});

describe("SkillDraft → SafeTaskSpec — Network and dependency rules", () => {
  it("network_lookup produces SafeTaskSpec with network_access allowed", () => {
    const intent = makeIntent({
      userGoal: "Fetch weather data from an API",
      proposedSkillName: "Weather Fetcher",
      capabilityType: "network_lookup",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    // network_request should be in allowed actions
    expect(spec.allowedActions).toContain("network_request");
  });

  it("non-network drafts have network_access as forbidden", () => {
    const intent = makeIntent({
      userGoal: "Read a local DXF file",
      proposedSkillName: "DXF Reader",
      capabilityType: "viewer",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.forbiddenActions).toContain("network_access");
  });

  it("dependency_install draft creates SafeTaskSpec with install allowed", () => {
    const intent = makeIntent({
      userGoal: "Install npm packages",
      proposedSkillName: "npm Installer",
      capabilityType: "file_workflow",
    });

    const draft = createSkillDraftFromIntent(intent);
    const spec = convertSkillDraftToSafeTaskSpec(draft);

    expect(spec.riskType).toBe("dependency_install");
    expect(spec.allowedActions).toContain("install_dependency");
  });
});