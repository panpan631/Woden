/**
 * SkillRiskClassifier v0 — Direct unit tests
 *
 * Tests the centralized risk classification logic independently.
 *
 * Audit coverage:
 * - Authority boundary mapping (external_network vs local_read_only)
 * - dependency_install boundary
 * - shell_system_access → mapped as highest risk
 * - destructive_operation → local_modify
 * - All 7 risk types map to correct authority boundaries
 */

import { describe, it, expect } from "vitest";
import {
  classifyRisk,
  classifyRiskType,
  mapRiskTypeToAuthorityBoundary,
  type SkillDraftRiskType,
} from "../shared/skillRiskClassifier";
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

describe("skillRiskClassifier — classifyRiskType", () => {
  it("classifies viewer capability as read_only", () => {
    const result = classifyRiskType(makeIntent({ capabilityType: "viewer" }));
    expect(result).toBe("read_only");
  });

  it("classifies converter capability as new_output", () => {
    const result = classifyRiskType(makeIntent({ capabilityType: "converter" }));
    expect(result).toBe("new_output");
  });

  it("classifies data_processing as new_output", () => {
    const result = classifyRiskType(makeIntent({
      capabilityType: "data_processing",
      userGoal: "Process CSV data",
    }));
    expect(result).toBe("new_output");
  });

  it("classifies delete/destructive intent as delete", () => {
    const result = classifyRiskType(makeIntent({
      userGoal: "Delete all temporary files",
      capabilityType: "file_workflow",
    }));
    expect(result).toBe("delete");
  });

  it("classifies modify/overwrite intent as overwrite_modify", () => {
    const result = classifyRiskType(makeIntent({
      userGoal: "Edit the project README",
      capabilityType: "file_workflow",
    }));
    expect(result).toBe("overwrite_modify");
  });

  it("classifies dependency install intent as dependency_install", () => {
    const result = classifyRiskType(makeIntent({
      userGoal: "Install npm packages",
      capabilityType: "file_workflow",
    }));
    expect(result).toBe("dependency_install");
  });

  it("classifies network_lookup capability as network_lookup", () => {
    const result = classifyRiskType(makeIntent({
      capabilityType: "network_lookup",
      userGoal: "Look up stock prices",
    }));
    expect(result).toBe("network_lookup");
  });

  it("classifies shell/system access as dependency_install (highest risk proxy)", () => {
    const result = classifyRiskType(makeIntent({
      userGoal: "Run a shell command to check system info",
      capabilityType: "file_workflow",
    }));
    expect(result).toBe("dependency_install");
  });

  it("classifies terminal/exec references as dependency_install", () => {
    const result = classifyRiskType(makeIntent({
      userGoal: "Execute a system command to clean logs",
      capabilityType: "file_workflow",
    }));
    expect(result).toBe("dependency_install");
  });

  it("classifies unknown capability as unknown", () => {
    const result = classifyRiskType(makeIntent({
      userGoal: "Do something with a workspace file",
      capabilityType: "file_workflow",
    }));
    expect(result).toBe("unknown");
  });

  it("is deterministic: same intent → same risk type", () => {
    const intent = makeIntent({
      userGoal: "Delete temporary files",
      capabilityType: "file_workflow",
    });
    expect(classifyRiskType(intent)).toBe(classifyRiskType(intent));
  });
});

describe("skillRiskClassifier — mapRiskTypeToAuthorityBoundary", () => {
  const testCases: [SkillDraftRiskType, string][] = [
    ["read_only", "local_read_only"],
    ["new_output", "local_modify"],
    ["overwrite_modify", "local_modify"],
    ["delete", "local_modify"],
    ["dependency_install", "dependency_install"],
    ["network_lookup", "external_network"],
    ["unknown", "local_read_only"],
  ];

  for (const [riskType, expectedBoundary] of testCases) {
    it(`${riskType} → ${expectedBoundary}`, () => {
      expect(mapRiskTypeToAuthorityBoundary(riskType)).toBe(expectedBoundary);
    });
  }
});

describe("skillRiskClassifier — classifyRisk (comprehensive)", () => {
  it("read_only: isReadOnly=true, no network, local_read_only boundary", () => {
    const result = classifyRisk(makeIntent({
      capabilityType: "viewer",
      userGoal: "View a DXF file",
    }));

    expect(result.riskType).toBe("read_only");
    expect(result.isReadOnly).toBe(true);
    expect(result.allowsOverwrite).toBe(false);
    expect(result.requiresNetwork).toBe(false);
    expect(result.authorityBoundary).toBe("local_read_only");
  });

  it("network_lookup: requiresNetwork=true, external_network boundary, not read_only", () => {
    const result = classifyRisk(makeIntent({
      capabilityType: "network_lookup",
      userGoal: "Fetch weather data",
    }));

    expect(result.riskType).toBe("network_lookup");
    expect(result.isReadOnly).toBe(false);
    expect(result.requiresNetwork).toBe(true);
    expect(result.authorityBoundary).toBe("external_network");
  });

  it("dependency_install: requiresDependencies=true, dependency_install boundary", () => {
    const result = classifyRisk(makeIntent({
      userGoal: "Install npm packages for the project",
      capabilityType: "file_workflow",
    }));

    expect(result.riskType).toBe("dependency_install");
    expect(result.requiresDependencies).toBe(true);
    expect(result.authorityBoundary).toBe("dependency_install");
    expect(result.isReadOnly).toBe(false);
  });

  it("overwrite_modify: allowsOverwrite=true, local_modify boundary", () => {
    const result = classifyRisk(makeIntent({
      userGoal: "Edit and update the README file",
      capabilityType: "file_workflow",
    }));

    expect(result.riskType).toBe("overwrite_modify");
    expect(result.allowsOverwrite).toBe(true);
    expect(result.authorityBoundary).toBe("local_modify");
  });

  it("delete: isReadOnly=false, local_modify boundary", () => {
    const result = classifyRisk(makeIntent({
      userGoal: "Remove unused cache files",
      capabilityType: "file_workflow",
    }));

    expect(result.riskType).toBe("delete");
    expect(result.isReadOnly).toBe(false);
    expect(result.authorityBoundary).toBe("local_modify");
  });

  it("external_network is NOT treated as local_read_only", () => {
    const netResult = classifyRisk(makeIntent({
      capabilityType: "network_lookup",
      userGoal: "Look up stock prices",
    }));
    const readResult = classifyRisk(makeIntent({
      capabilityType: "viewer",
      userGoal: "View a file",
    }));

    // Network lookup has external_network, viewer has local_read_only
    expect(netResult.authorityBoundary).toBe("external_network");
    expect(readResult.authorityBoundary).toBe("local_read_only");
    expect(netResult.authorityBoundary).not.toBe(readResult.authorityBoundary);
  });

  it("dependency_install is not treated as local_read_only or local_modify", () => {
    const depResult = classifyRisk(makeIntent({
      userGoal: "Install npm packages",
      capabilityType: "file_workflow",
    }));

    expect(depResult.authorityBoundary).toBe("dependency_install");
    expect(depResult.authorityBoundary).not.toBe("local_read_only");
    expect(depResult.authorityBoundary).not.toBe("local_modify");
  });

  it("shell_system_access references are classified as highest risk (dependency_install proxy)", () => {
    const shellResult = classifyRisk(makeIntent({
      userGoal: "Execute a shell command to configure the environment",
      capabilityType: "file_workflow",
    }));

    // Shell access is mapped to dependency_install as the highest available risk proxy
    expect(shellResult.riskType).toBe("dependency_install");
    expect(shellResult.authorityBoundary).toBe("dependency_install");
    expect(shellResult.isReadOnly).toBe(false);
  });

  it("unknown risk defaults to local_read_only (most restrictive)", () => {
    const result = classifyRisk(makeIntent({
      userGoal: "Run a generic task on workspace files",
      capabilityType: "file_workflow",
    }));

    expect(result.riskType).toBe("unknown");
    expect(result.authorityBoundary).toBe("local_read_only");
    expect(result.isReadOnly).toBe(false); // unknown is NOT read_only
  });
});