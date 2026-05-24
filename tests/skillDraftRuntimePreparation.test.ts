/**
 * SkillDraft Runtime Preparation Tests v0
 *
 * Tests for shared/skillDraftRuntimePreparation.ts
 *
 * Coverage:
 * - Invalid drafts rejected (validateDraftForRuntimeMapping)
 * - Executable payload detection (assertNonExecutableDraft)
 * - Malformed SafeTaskSpec rejection (validateSafeTaskSpecBoundary)
 * - Authority mismatch rejection (verifyRuntimeConsumptionInvariants)
 * - Normalization stability (normalizeSkillName, normalizeInputTypes, normalizeOutputTypes)
 * - Deterministic outputs
 * - Immutability
 */

import { describe, it, expect } from "vitest";
import {
  validateDraftForRuntimeMapping,
  validateSafeTaskSpecBoundary,
  assertNonExecutableDraft,
  verifyRuntimeConsumptionInvariants,
  normalizeSkillName,
  normalizeInputTypes,
  normalizeOutputTypes,
} from "../shared/skillDraftRuntimePreparation";
import type { SkillDraft } from "../shared/skillDraft";
import { type SafeTaskSpec, createSafeTaskSpec } from "../shared/safeTaskSpec";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return {
    id: "sd_test_draft",
    sourceIntentUserGoal: "View a DXF file",
    proposedSkillName: "DXF Viewer",
    domain: "CAD",
    capabilityCategory: "viewer",
    capabilityType: "viewer",
    riskType: "read_only",
    authorityBoundary: "local_read_only" as const,
    approvalState: "approved",
    inputTypes: ["dxf"],
    outputTypes: ["preview"],
    allowedActions: ["read_file", "generate_preview"],
    forbiddenActions: ["delete", "overwrite", "network_access", "install_dependency"],
    isReadOnly: true,
    requiresUserConfirmation: false,
    requiresPreview: false,
    missingInfo: [],
    reviewStatus: "draft",
    ...overrides,
  };
}

function makeSpec(overrides: Partial<SafeTaskSpec> = {}, rawOverrides?: Partial<SafeTaskSpec>): SafeTaskSpec {
  const spec = createSafeTaskSpec({
    id: "sd_sd_test_draft",
    userGoal: "DXF Viewer: View a DXF file",
    category: "document",
    riskType: "read_only",
    files: ["*.dxf"],
    folders: [],
    outputMode: "none",
    allowedActions: ["read_file", "generate_preview"],
    forbiddenActions: [
      "delete",
      "overwrite_without_confirmation",
      "permission_bypass",
      "hidden_background_execution",
      "network_access",
      "install_dependency",
    ],
    ...overrides,
  });
  // Apply raw overrides after createSafeTaskSpec to bypass derived defaults
  if (rawOverrides) {
    return { ...spec, ...rawOverrides } as SafeTaskSpec;
  }
  return spec;
}

// ── validateDraftForRuntimeMapping ──────────────────────────────────────────

describe("validateDraftForRuntimeMapping", () => {
  it("accepts a fully valid approved draft", () => {
    const draft = makeDraft();
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(true);
    expect(result.ready).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("rejects draft with empty id", () => {
    const draft = makeDraft({ id: "" });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.ready).toBe(false);
    expect(result.issues.some((i) => i.includes("id"))).toBe(true);
  });

  it("rejects draft with empty sourceIntentUserGoal", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "" });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.ready).toBe(false);
    expect(result.issues.some((i) => i.includes("sourceIntentUserGoal"))).toBe(true);
  });

  it("rejects draft with unknown riskType", () => {
    const draft = makeDraft({ riskType: "unknown" as const });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("riskType is unknown"))).toBe(true);
  });

  it("rejects draft with rejected reviewStatus", () => {
    const draft = makeDraft({ reviewStatus: "rejected" as const });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("reviewStatus is 'rejected'"))).toBe(true);
  });

  it("rejects draft with pending_review approvalState", () => {
    const draft = makeDraft({ approvalState: "pending_review" as const });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("approvalState is 'pending_review'"))).toBe(true);
  });

  it("rejects draft with rejected approvalState", () => {
    const draft = makeDraft({ approvalState: "rejected" as const });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("approvalState is 'rejected'"))).toBe(true);
  });

  it("rejects draft with changes_requested approvalState", () => {
    const draft = makeDraft({ approvalState: "changes_requested" as const });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("approvalState is 'changes_requested'"))).toBe(true);
  });

  it("detects inconsistency: read_only draft with requiresUserConfirmation=true", () => {
    const draft = makeDraft({
      riskType: "read_only" as const,
      requiresUserConfirmation: true,
    });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("read_only draft should not require user confirmation"))).toBe(true);
  });

  it("rejects invalid authorityBoundary", () => {
    const draft = makeDraft({ authorityBoundary: "invalid_boundary" as any });
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("not a valid boundary"))).toBe(true);
  });

  it("validates approved drafts with all authority boundaries", () => {
    const boundaries = [
      "local_read_only",
      "local_modify",
      "external_network",
      "dependency_install",
      "shell_system_access",
    ] as const;

    for (const boundary of boundaries) {
      const draft = makeDraft({
        authorityBoundary: boundary,
        riskType: boundary === "dependency_install" ? "dependency_install" as const
          : boundary === "external_network" ? "network_lookup" as const
          : boundary === "shell_system_access" ? "dependency_install" as const
          : boundary === "local_read_only" ? "read_only" as const
          : "new_output" as const,
        isReadOnly: boundary === "local_read_only",
        requiresUserConfirmation: boundary !== "local_read_only",
        requiresPreview: boundary !== "local_read_only",
        allowedActions: boundary === "external_network" ? ["network_request"] : ["read_file"],
        forbiddenActions: boundary === "external_network"
          ? ["modify_local_files", "delete"]
          : ["delete", "network_access"],
      });

      const result = validateDraftForRuntimeMapping(draft);
      expect(result.valid).toBe(true);
    }
  });

  it("validates approved draft with dependency_install boundary and proper riskType", () => {
    const draft = makeDraft({
      authorityBoundary: "dependency_install" as const,
      riskType: "dependency_install" as const,
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });

    const result = validateDraftForRuntimeMapping(draft);
    expect(result.valid).toBe(true);
  });

  it("detects mismatch: dependency_install boundary but wrong riskType", () => {
    const draft = makeDraft({
      authorityBoundary: "dependency_install" as const,
      riskType: "read_only" as const,
    });

    const result = validateDraftForRuntimeMapping(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("authorityBoundary is 'dependency_install' but riskType is not"))).toBe(true);
  });

  it("detects mismatch: external_network boundary but wrong riskType", () => {
    const draft = makeDraft({
      authorityBoundary: "external_network" as const,
      riskType: "read_only" as const,
    });

    const result = validateDraftForRuntimeMapping(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("authorityBoundary is 'external_network' but riskType is not 'network_lookup'"))).toBe(true);
  });

  it("detects mismatch: local_read_only boundary but isReadOnly=false", () => {
    const draft = makeDraft({
      authorityBoundary: "local_read_only" as const,
      isReadOnly: false,
    });

    const result = validateDraftForRuntimeMapping(draft);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("authorityBoundary is 'local_read_only' but isReadOnly is false"))).toBe(true);
  });

  it("approvalState 'approved' does NOT imply execution permission — only returns valid", () => {
    const draft = makeDraft();
    const result = validateDraftForRuntimeMapping(draft);

    expect(result.valid).toBe(true);
    // The result should NOT contain any execution-related statements
    expect(result.issues.some((i) => i.includes("execute"))).toBe(false);
    expect(result.issues.some((i) => i.includes("run"))).toBe(false);
    expect(result.issues.some((i) => i.includes("plan"))).toBe(false);
  });

  it("does not mutate the draft", () => {
    const draft = makeDraft();
    const original = { ...draft };

    validateDraftForRuntimeMapping(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.sourceIntentUserGoal).toBe(original.sourceIntentUserGoal);
    expect(draft.approvalState).toBe(original.approvalState);
  });
});

// ── validateSafeTaskSpecBoundary ───────────────────────────────────────────

describe("validateSafeTaskSpecBoundary", () => {
  it("accepts a valid read_only SafeTaskSpec", () => {
    const spec = makeSpec();
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(true);
    expect(result.ready).toBe(true);
  });

  it("rejects spec with empty id", () => {
    const spec = makeSpec({ id: "" });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("id"))).toBe(true);
  });

  it("rejects spec with empty userGoal", () => {
    const spec = makeSpec({ userGoal: "" });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("userGoal"))).toBe(true);
  });

  it("rejects spec containing RuntimePlan-only fields", () => {
    // Simulate a spec with leaked RuntimePlan fields
    const spec = makeSpec() as SafeTaskSpec & { planId: string };
    (spec as any).planId = "leaked_plan_id";

    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("RuntimePlan-only field"))).toBe(true);
    expect(result.issues.some((i) => i.includes("planId"))).toBe(true);
  });

  it("rejects spec containing multiple RuntimePlan fields", () => {
    const spec = makeSpec() as SafeTaskSpec & { planId: string; mapperVersion: string };
    (spec as any).planId = "leaked_plan_id";
    (spec as any).mapperVersion = "v0";

    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.filter((i) => i.includes("RuntimePlan-only field"))).toHaveLength(2);
  });

  it("detects inconsistency: read_only with non-none output mode", () => {
    const spec = makeSpec({ riskType: "read_only" as const });
    // Override output mode after creation (createSafeTaskSpec derives it from riskType)
    const modified = { ...spec, outputPolicy: { ...spec.outputPolicy, mode: "new_file" as const } };

    const result = validateSafeTaskSpecBoundary(modified);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("read_only risk type requires outputPolicy.mode to be 'none'"))).toBe(true);
  });

  it("detects missing requiresConfirmation for high-risk types", () => {
    // Use rawOverride to bypass createSafeTaskSpec's derived requiresConfirmation
    const spec = makeSpec({ riskType: "delete" as const }, { requiresConfirmation: false });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("requires requiresConfirmation to be true"))).toBe(true);
  });

  it("detects missing requiresPreview for non-read-only types", () => {
    // Use rawOverride to bypass createSafeTaskSpec's derived requiresPreview
    const spec = makeSpec({ riskType: "new_output" as const }, { requiresPreview: false });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("requires requiresPreview to be true"))).toBe(true);
  });

  it("rejects spec with no forbidden actions", () => {
    // Use rawOverride to bypass createSafeTaskSpec's DEFAULT_FORBIDDEN_ACTIONS merge
    const spec = makeSpec({}, { forbiddenActions: [] });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("at least one forbidden action"))).toBe(true);
  });

  it("rejects spec with execution indicators in allowedActions", () => {
    const spec = makeSpec({
      allowedActions: ["read_file", "run_shell_command"],
    });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("execution indicator"))).toBe(true);
    expect(result.issues.some((i) => i.includes("run_shell_command"))).toBe(true);
  });

  it("rejects spec with execution indicators in forbiddenActions", () => {
    const spec = makeSpec({
      forbiddenActions: ["delete", "execute_script"],
    });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("execution indicator"))).toBe(true);
    expect(result.issues.some((i) => i.includes("execute_script"))).toBe(true);
  });

  it("detects multiple execution indicator patterns", () => {
    const spec = makeSpec({
      allowedActions: ["read_file", "shell_exec", "spawn_worker"],
      forbiddenActions: ["delete", "run_process"],
    });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(false);
    // shell_exec matches 'shell' and 'exec'; spawn_worker matches 'spawn';
    // run_process matches 'run' and 'process' → 5 total execution indicator issues
    expect(result.issues.filter((i) => i.includes("execution indicator"))).toHaveLength(5);
  });

  it("accepts valid non-read-only specs (requiresConfirmation and requiresPreview set correctly)", () => {
    const spec = makeSpec({
      riskType: "new_output" as const,
      outputMode: "new_file" as const,
      allowedActions: ["read_file", "create_file"],
      requiresConfirmation: true,
      requiresPreview: true,
    });
    const result = validateSafeTaskSpecBoundary(spec);

    expect(result.valid).toBe(true);
  });

  it("does not mutate the spec", () => {
    const spec = makeSpec();
    const original = { ...spec };

    validateSafeTaskSpecBoundary(spec);

    expect(spec.id).toBe(original.id);
    expect(spec.userGoal).toBe(original.userGoal);
  });
});

// ── assertNonExecutableDraft ──────────────────────────────────────────────

describe("assertNonExecutableDraft", () => {
  it("confirms a clean draft is non-executable", () => {
    const draft = makeDraft();
    const result = assertNonExecutableDraft(draft);

    expect(result.isNonExecutable).toBe(true);
    expect(result.executableIndicators).toHaveLength(0);
  });

  it("detects script field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { script: string };
    (draft as any).script = "console.log('evil')";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("script"))).toBe(true);
  });

  it("detects command field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { command: string };
    (draft as any).command = "rm -rf /";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("command"))).toBe(true);
  });

  it("detects handler field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { handler: string };
    (draft as any).handler = "delete_all_files";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("handler"))).toBe(true);
  });

  it("detects callback field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { callback: string };
    (draft as any).callback = "onExecute";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("callback"))).toBe(true);
  });

  it("detects payload field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { payload: string };
    (draft as any).payload = "base64encodedbinary";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("payload"))).toBe(true);
  });

  it("detects runtimeOrchestration field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { runtimeOrchestration: string };
    (draft as any).runtimeOrchestration = "auto_execute";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("runtimeOrchestration"))).toBe(true);
  });

  it("detects officialSkillId field on draft object", () => {
    const draft = makeDraft() as SkillDraft & { officialSkillId: string };
    (draft as any).officialSkillId = "org.skill.marketplace";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("officialSkillId"))).toBe(true);
  });

  it("detects executable hints in field values (sourceIntentUserGoal)", () => {
    const draft = makeDraft({
      sourceIntentUserGoal: "Execute a shell command to clean files",
    });

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("sourceIntentUserGoal"))).toBe(true);
  });

  it("detects executable hints in proposedSkillName", () => {
    const draft = makeDraft({
      proposedSkillName: "Shell Executor",
    });

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("proposedSkillName"))).toBe(true);
  });

  it("detects executable hints in domain", () => {
    const draft = makeDraft({
      domain: "shell_scripts",
    });

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("domain"))).toBe(true);
  });

  it("detects executable hints in allowedActions", () => {
    const draft = makeDraft({
      allowedActions: ["read_file", "execute_command"],
    });

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("allowedAction"))).toBe(true);
  });

  it("detects executable hints in forbiddenActions", () => {
    const draft = makeDraft({
      forbiddenActions: ["delete", "run_system_script"],
    });

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.some((i) => i.includes("forbiddenAction"))).toBe(true);
  });

  it("reports all executable indicators found", () => {
    const draft = makeDraft() as SkillDraft & { script: string; command: string };
    (draft as any).script = "evil.js";
    (draft as any).command = "rm -rf";
    (draft as any).handler = "onExecute";

    const result = assertNonExecutableDraft(draft);
    expect(result.isNonExecutable).toBe(false);
    expect(result.executableIndicators.length).toBeGreaterThanOrEqual(3);
  });

  it("does not mutate the draft", () => {
    const draft = makeDraft();
    const original = { ...draft };

    assertNonExecutableDraft(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.sourceIntentUserGoal).toBe(original.sourceIntentUserGoal);
  });
});

// ── verifyRuntimeConsumptionInvariants ─────────────────────────────────────

describe("verifyRuntimeConsumptionInvariants", () => {
  it("passes for a valid draft-to-spec mapping", () => {
    const draft = makeDraft();
    const spec = makeSpec();
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(true);
    expect(result.checks.approvalStateCompatible).toBe(true);
    expect(result.checks.requiresConfirmationCompatible).toBe(true);
    expect(result.checks.requiresPreviewCompatible).toBe(true);
    expect(result.checks.forbiddenActionsConsistent).toBe(true);
    expect(result.checks.authorityBoundaryConsistent).toBe(true);
    expect(result.details).toHaveLength(0);
  });

  it("detects approvalState 'approved' with auditRequired=false", () => {
    const draft = makeDraft({ approvalState: "approved" as const });
    // Use rawOverride to bypass createSafeTaskSpec's derived auditRequired=true
    const spec = makeSpec({}, { auditRequired: false });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.approvalStateCompatible).toBe(false);
    expect(result.details.some((d) => d.includes("auditRequired"))).toBe(true);
  });

  it("detects undefined approvalState", () => {
    const draft = makeDraft({ approvalState: "" as any });
    const spec = makeSpec();
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.approvalStateCompatible).toBe(false);
  });

  it("detects requiresUserConfirmation=true but spec.requiresConfirmation=false", () => {
    const draft = makeDraft({
      riskType: "new_output" as const,
      requiresUserConfirmation: true,
    });
    const spec = makeSpec({ requiresConfirmation: false });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.requiresConfirmationCompatible).toBe(false);
    expect(result.details.some((d) => d.includes("requiresUserConfirmation"))).toBe(true);
  });

  it("detects requiresPreview=true but spec.requiresPreview=false", () => {
    const draft = makeDraft({
      riskType: "new_output" as const,
      requiresPreview: true,
    });
    const spec = makeSpec({ requiresPreview: false });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.requiresPreviewCompatible).toBe(false);
    expect(result.details.some((d) => d.includes("requiresPreview"))).toBe(true);
  });

  it("detects forbiddenAction downgrade (draft forbids install_dependency but spec doesn't)", () => {
    const draft = makeDraft({
      riskType: "new_output" as const,
      authorityBoundary: "local_modify" as const,
      forbiddenActions: ["delete", "install_dependency", "network_access"],
    });
    // Use rawOverride to bypass createSafeTaskSpec's DEFAULT_FORBIDDEN_ACTIONS merge
    const spec = makeSpec({
      riskType: "new_output" as const,
    }, {
      forbiddenActions: ["delete", "overwrite_without_confirmation", "permission_bypass", "hidden_background_execution"],
    });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.forbiddenActionsConsistent).toBe(false);
    expect(result.details.some((d) => d.includes("install_dependency"))).toBe(true);
  });

  it("detects authority boundary mismatch: local_read_only with non-read-only spec", () => {
    const draft = makeDraft({
      authorityBoundary: "local_read_only" as const,
      riskType: "read_only" as const,
    });
    const spec = makeSpec({ riskType: "new_output" as const });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.authorityBoundaryConsistent).toBe(false);
    expect(result.details.some((d) => d.includes("local_read_only"))).toBe(true);
  });

  it("detects authority boundary mismatch: external_network with non-read-only spec", () => {
    const draft = makeDraft({
      authorityBoundary: "external_network" as const,
      riskType: "network_lookup" as const,
    });
    const spec = makeSpec({ riskType: "overwrite_modify" as const });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.authorityBoundaryConsistent).toBe(false);
    expect(result.details.some((d) => d.includes("external_network"))).toBe(true);
  });

  it("detects authority boundary mismatch: dependency_install with non-dependency_install spec", () => {
    const draft = makeDraft({
      authorityBoundary: "dependency_install" as const,
      riskType: "dependency_install" as const,
    });
    const spec = makeSpec({ riskType: "read_only" as const });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.authorityBoundaryConsistent).toBe(false);
    expect(result.details.some((d) => d.includes("dependency_install"))).toBe(true);
  });

  it("detects authority boundary mismatch: shell_system_access without dependency_install proxy", () => {
    const draft = makeDraft({
      authorityBoundary: "shell_system_access" as const,
      riskType: "dependency_install" as const,
    });
    const spec = makeSpec({ riskType: "read_only" as const });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    expect(result.checks.authorityBoundaryConsistent).toBe(false);
    expect(result.details.some((d) => d.includes("shell_system_access"))).toBe(true);
  });

  it("handles local_modify boundary with valid riskTypes", () => {
    const draft = makeDraft({
      authorityBoundary: "local_modify" as const,
      riskType: "new_output" as const,
    });
    const spec = makeSpec({ riskType: "new_output" as const });
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(true);
    expect(result.checks.authorityBoundaryConsistent).toBe(true);
  });

  it("reports multiple failing invariants simultaneously", () => {
    const draft = makeDraft({
      riskType: "new_output" as const,
      authorityBoundary: "shell_system_access" as const,
      approvalState: "approved" as const,
      requiresPreview: true,
      requiresUserConfirmation: true,
    });
    // Use rawOverride to bypass createSafeTaskSpec's derived defaults
    const spec = makeSpec({}, {
      id: "sd_sd_test_draft",
      userGoal: "DXF Viewer: View a DXF file",
      category: "document",
      riskType: "read_only",
      auditRequired: false,
      requiresConfirmation: false,
      requiresPreview: false,
      allowedActions: ["read_file", "generate_preview"],
      forbiddenActions: ["delete", "network_access", "install_dependency"],
      inputScope: { files: ["*.dxf"], folders: [] },
      outputPolicy: { mode: "none", allowOverwrite: false },
      executionMode: "dry_run_first",
      missingInfo: [],
    } as SafeTaskSpec);
    const result = verifyRuntimeConsumptionInvariants(draft, spec);

    expect(result.consistent).toBe(false);
    // Should detect multiple issues: approvalState, requiresConfirmation, requiresPreview, authorityBoundary
    expect(result.details.length).toBeGreaterThanOrEqual(4);
  });

  it("does not mutate draft or spec", () => {
    const draft = makeDraft();
    const spec = makeSpec();
    const draftOriginal = { ...draft };
    const specOriginal = { ...spec };

    verifyRuntimeConsumptionInvariants(draft, spec);

    expect(draft.id).toBe(draftOriginal.id);
    expect(spec.id).toBe(specOriginal.id);
  });
});

// ── normalizeSkillName ─────────────────────────────────────────────────────

describe("normalizeSkillName", () => {
  it("trims leading and trailing whitespace", () => {
    expect(normalizeSkillName("  DXF Viewer  ")).toBe("Dxf Viewer");
  });

  it("collapses multiple spaces into one", () => {
    expect(normalizeSkillName("CSV  to   JSON Converter")).toBe("Csv To Json Converter");
  });

  it("capitalizes first letter of each word", () => {
    expect(normalizeSkillName("csv to json converter")).toBe("Csv To Json Converter");
  });

  it("strips non-alphanumeric characters except hyphens and underscores", () => {
    expect(normalizeSkillName("DXF@Viewer!")).toBe("Dxfviewer");
  });

  it("preserves hyphens", () => {
    expect(normalizeSkillName("file-to-pdf")).toBe("File-To-Pdf");
  });

  it("preserves underscores", () => {
    expect(normalizeSkillName("data_processor_v2")).toBe("Data_processor_v2");
  });

  it("handles empty string", () => {
    expect(normalizeSkillName("")).toBe("");
  });

  it("handles whitespace-only string", () => {
    expect(normalizeSkillName("   ")).toBe("");
  });

  it("handles mixed case input", () => {
    expect(normalizeSkillName("DXF FILE Viewer")).toBe("Dxf File Viewer");
  });

  it("is deterministic: same input → same output", () => {
    const input = "  convert  csv to   json  ";
    const result1 = normalizeSkillName(input);
    const result2 = normalizeSkillName(input);
    expect(result1).toBe(result2);
  });

  it("does not mutate the input", () => {
    const input = "  DXF Viewer  ";
    const original = input;
    normalizeSkillName(input);
    expect(input).toBe(original);
  });
});

// ── normalizeInputTypes ───────────────────────────────────────────────────

describe("normalizeInputTypes", () => {
  it("lowercases all types", () => {
    expect(normalizeInputTypes(["DXF", "CSV", "JSON"])).toEqual(["csv", "dxf", "json"]);
  });

  it("trims whitespace", () => {
    expect(normalizeInputTypes(["  dxf ", " csv  "])).toEqual(["csv", "dxf"]);
  });

  it("deduplicates types", () => {
    expect(normalizeInputTypes(["dxf", "dxf", "csv", "csv"])).toEqual(["csv", "dxf"]);
  });

  it("sorts alphabetically", () => {
    expect(normalizeInputTypes(["csv", "dxf", "json"])).toEqual(["csv", "dxf", "json"]);
    expect(normalizeInputTypes(["json", "csv", "dxf"])).toEqual(["csv", "dxf", "json"]);
  });

  it("removes empty strings", () => {
    expect(normalizeInputTypes(["dxf", "", "csv", "  "])).toEqual(["csv", "dxf"]);
  });

  it("handles empty array", () => {
    expect(normalizeInputTypes([])).toEqual([]);
  });

  it("is deterministic: same input → same output", () => {
    const input = ["JSON", "csv", "  dxf  "];
    const result1 = normalizeInputTypes(input);
    const result2 = normalizeInputTypes(input);
    expect(result1).toEqual(result2);
  });

  it("returns a new array (immutable)", () => {
    const input = ["dxf", "csv"];
    const result = normalizeInputTypes(input);

    expect(result).not.toBe(input);
    expect(result).toEqual(["csv", "dxf"]);

    // Mutating result doesn't affect input
    (result as string[]).push("json");
    expect(input).toEqual(["dxf", "csv"]);
  });

  it("does not mutate the input", () => {
    const input = ["DXF", "CSV", "JSON"];
    const original = [...input];
    normalizeInputTypes(input);
    expect(input).toEqual(original);
  });
});

// ── normalizeOutputTypes ──────────────────────────────────────────────────

describe("normalizeOutputTypes", () => {
  it("lowercases all types", () => {
    expect(normalizeOutputTypes(["Preview", "CSV"])).toEqual(["csv", "preview"]);
  });

  it("trims whitespace", () => {
    expect(normalizeOutputTypes(["  preview ", " csv  "])).toEqual(["csv", "preview"]);
  });

  it("deduplicates types", () => {
    expect(normalizeOutputTypes(["preview", "preview", "csv"])).toEqual(["csv", "preview"]);
  });

  it("sorts alphabetically", () => {
    expect(normalizeOutputTypes(["csv", "preview", "json"])).toEqual(["csv", "json", "preview"]);
  });

  it("removes empty strings", () => {
    expect(normalizeOutputTypes(["preview", "", "csv", "  "])).toEqual(["csv", "preview"]);
  });

  it("maps synonyms to canonical forms: display → preview", () => {
    expect(normalizeOutputTypes(["display"])).toEqual(["preview"]);
  });

  it("maps synonyms: show → preview", () => {
    expect(normalizeOutputTypes(["show"])).toEqual(["preview"]);
  });

  it("maps synonyms: render → preview", () => {
    expect(normalizeOutputTypes(["render"])).toEqual(["preview"]);
  });

  it("maps synonyms: view → preview", () => {
    expect(normalizeOutputTypes(["view"])).toEqual(["preview"]);
  });

  it("maps synonyms: txt → text", () => {
    expect(normalizeOutputTypes(["txt"])).toEqual(["text"]);
  });

  it("maps synonyms: markdown → text", () => {
    expect(normalizeOutputTypes(["markdown"])).toEqual(["text"]);
  });

  it("maps synonyms: md → text", () => {
    expect(normalizeOutputTypes(["md"])).toEqual(["text"]);
  });

  it("deduplicates after synonym mapping", () => {
    expect(normalizeOutputTypes(["preview", "display", "show", "view", "render"])).toEqual(["preview"]);
  });

  it("deduplicates after synonym mapping (text variants)", () => {
    expect(normalizeOutputTypes(["text", "txt", "markdown", "md"])).toEqual(["text"]);
  });

  it("handles empty array", () => {
    expect(normalizeOutputTypes([])).toEqual([]);
  });

  it("is deterministic: same input → same output", () => {
    const input = ["display", "csv", "  preview  "];
    const result1 = normalizeOutputTypes(input);
    const result2 = normalizeOutputTypes(input);
    expect(result1).toEqual(result2);
  });

  it("returns a new array (immutable)", () => {
    const input = ["preview", "csv"];
    const result = normalizeOutputTypes(input);

    expect(result).not.toBe(input);
    expect(result).toEqual(["csv", "preview"]);

    // Mutating result doesn't affect input
    (result as string[]).push("json");
    expect(input).toEqual(["preview", "csv"]);
  });

  it("does not mutate the input", () => {
    const input = ["Preview", "CSV", "JSON"];
    const original = [...input];
    normalizeOutputTypes(input);
    expect(input).toEqual(original);
  });
});