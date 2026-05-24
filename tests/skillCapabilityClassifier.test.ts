/**
 * SkillCapabilityClassifier v0 — Direct unit tests
 *
 * Tests the centralized capability classification logic independently.
 *
 * Audit coverage:
 * - All 7 capability categories return correct authority boundaries
 * - destructive_operation → local_modify (NOT higher risk)
 * - viewer → local_read_only
 * - network_lookup → external_network
 * - dependency_install → dependency_install
 * - Deterministic: same input → same output
 */

import { describe, it, expect } from "vitest";
import {
  classifyCapability,
  classifyCapabilityCategory,
  type SkillCapabilityCategory,
} from "../shared/skillCapabilityClassifier";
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

describe("skillCapabilityClassifier — classifyCapabilityCategory", () => {
  it("viewer capability → viewer", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "viewer",
    }))).toBe("viewer");
  });

  it("converter capability → converter", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "converter",
      userGoal: "Convert SVG to PNG",
    }))).toBe("converter");
  });

  it("network_lookup → network_lookup", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "network_lookup",
    }))).toBe("network_lookup");
  });

  it("delete/destructive keywords → destructive_operation", () => {
    expect(classifyCapabilityCategory(makeIntent({
      userGoal: "Delete temporary files from the system",
      capabilityType: "file_workflow",
    }))).toBe("destructive_operation");
  });

  it("dependency install keywords → dependency_install", () => {
    // NOTE: The capability classifier uses specific regex patterns:
    // npm install, pip install, setup.*env, apt.*install, brew.*install
    // "Install npm packages" does NOT match because words must be adjacent
    expect(classifyCapabilityCategory(makeIntent({
      userGoal: "Run npm install for dependencies",
      capabilityType: "file_workflow",
    }))).toBe("dependency_install");
  });

  it("generator keywords → generator", () => {
    expect(classifyCapabilityCategory(makeIntent({
      userGoal: "Generate a new report from data",
      capabilityType: "file_workflow",
    }))).toBe("generator");
  });

  it("editor keywords → editor", () => {
    expect(classifyCapabilityCategory(makeIntent({
      userGoal: "Edit the project configuration file",
      capabilityType: "file_workflow",
    }))).toBe("editor");
  });

  it("data_processing with report/summary → generator", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "data_processing",
      userGoal: "Create a summary report from logs",
    }))).toBe("generator");
  });

  it("data_processing without generation keywords → converter", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "data_processing",
      userGoal: "Process CSV data into JSON",
    }))).toBe("converter");
  });

  it("file_workflow with read/view keywords → viewer", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "file_workflow",
      userGoal: "Read and display the log file",
    }))).toBe("viewer");
  });

  it("file_workflow with non-read keywords → editor", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "file_workflow",
      userGoal: "Process files in the workspace",
    }))).toBe("editor");
  });

  it("unknown capability type → viewer (most restrictive)", () => {
    expect(classifyCapabilityCategory(makeIntent({
      capabilityType: "unknown" as any,
      userGoal: "Do something",
    }))).toBe("viewer");
  });

  it("is deterministic: same intent → same category", () => {
    const intent = makeIntent({
      userGoal: "Delete temporary files",
      capabilityType: "file_workflow",
    });
    expect(classifyCapabilityCategory(intent)).toBe(
      classifyCapabilityCategory(intent)
    );
  });
});

describe("skillCapabilityClassifier — classifyCapability (comprehensive)", () => {
  it("viewer: isReadOnly=true, generatesOutput=false, local_read_only boundary", () => {
    const result = classifyCapability(makeIntent({
      capabilityType: "viewer",
      userGoal: "View a DXF file",
    }));

    expect(result.category).toBe("viewer");
    expect(result.isReadOnly).toBe(true);
    expect(result.generatesOutput).toBe(false);
    expect(result.modifiesExisting).toBe(false);
    expect(result.requiresNetwork).toBe(false);
    expect(result.isDestructive).toBe(false);
    expect(result.authorityBoundary).toBe("local_read_only");
  });

  it("converter: generatesOutput=true, local_modify boundary", () => {
    const result = classifyCapability(makeIntent({
      capabilityType: "converter",
      userGoal: "Convert SVG to PNG",
    }));

    expect(result.category).toBe("converter");
    expect(result.generatesOutput).toBe(true);
    expect(result.modifiesExisting).toBe(false);
    expect(result.authorityBoundary).toBe("local_modify");
  });

  it("generator: generatesOutput=true, local_modify boundary", () => {
    const result = classifyCapability(makeIntent({
      userGoal: "Generate a new report from data",
      capabilityType: "file_workflow",
    }));

    expect(result.category).toBe("generator");
    expect(result.generatesOutput).toBe(true);
    expect(result.authorityBoundary).toBe("local_modify");
  });

  it("editor: modifiesExisting=true, local_modify boundary", () => {
    const result = classifyCapability(makeIntent({
      userGoal: "Edit the project configuration file",
      capabilityType: "file_workflow",
    }));

    expect(result.category).toBe("editor");
    expect(result.modifiesExisting).toBe(true);
    expect(result.authorityBoundary).toBe("local_modify");
  });

  it("network_lookup: requiresNetwork=true, external_network boundary", () => {
    const result = classifyCapability(makeIntent({
      capabilityType: "network_lookup",
      userGoal: "Look up stock prices",
    }));

    expect(result.category).toBe("network_lookup");
    expect(result.requiresNetwork).toBe(true);
    expect(result.authorityBoundary).toBe("external_network");
  });

  it("dependency_install: dependency_install boundary, not destructive", () => {
    const result = classifyCapability(makeIntent({
      userGoal: "Run npm install for dependencies",
      capabilityType: "file_workflow",
    }));

    expect(result.category).toBe("dependency_install");
    expect(result.authorityBoundary).toBe("dependency_install");
    expect(result.isDestructive).toBe(false);
  });

  it("destructive_operation: isDestructive=true, local_modify boundary", () => {
    const result = classifyCapability(makeIntent({
      userGoal: "Delete temporary files from the system",
      capabilityType: "file_workflow",
    }));

    expect(result.category).toBe("destructive_operation");
    expect(result.isDestructive).toBe(true);
    // destructive_operation maps to local_modify, NOT to shell_system_access
    expect(result.authorityBoundary).toBe("local_modify");
    expect(result.authorityBoundary).not.toBe("dependency_install");
  });

  it("destructive_operation does NOT imply shell_system_access boundary", () => {
    const result = classifyCapability(makeIntent({
      userGoal: "Delete temporary files from the system",
      capabilityType: "file_workflow",
    }));

    // Verify that delete/destructive does NOT escalate to a higher boundary
    expect(result.authorityBoundary).toBe("local_modify");
    expect(result.requiresNetwork).toBe(false);
  });

  it("network_lookup does NOT map to local_read_only", () => {
    const result = classifyCapability(makeIntent({
      capabilityType: "network_lookup",
    }));

    expect(result.authorityBoundary).toBe("external_network");
    expect(result.authorityBoundary).not.toBe("local_read_only");
  });

  it("dependency_install does NOT map to local_read_only or local_modify", () => {
    const result = classifyCapability(makeIntent({
      userGoal: "Run npm install for dependencies",
      capabilityType: "file_workflow",
    }));

    expect(result.authorityBoundary).toBe("dependency_install");
    expect(result.authorityBoundary).not.toBe("local_read_only");
    expect(result.authorityBoundary).not.toBe("local_modify");
  });

  it("classifyCapability does not mutate the input intent", () => {
    const intent = makeIntent({
      userGoal: "Delete temporary files",
      capabilityType: "file_workflow",
    });
    const copy = { ...intent };

    classifyCapability(intent);

    expect(intent).toEqual(copy);
  });
});