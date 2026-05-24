import { describe, expect, it } from "vitest";
import type { SkillCreationState } from "../shared/skillCreationState";
import { simulateSkillCreationTurn } from "../shared/skillCreationSimulation";

function idleState(): SkillCreationState {
  return { phase: "idle" };
}

describe("simulateSkillCreationTurn", () => {
  it("routes vague CAD viewer input to clarification_required", () => {
    const result = simulateSkillCreationTurn({
      currentState: idleState(),
      userMessage: "I need a CAD viewer",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "I need a CAD viewer",
        proposedSkillName: "CAD Viewer",
        domain: "CAD",
        capabilityType: "viewer",
        riskLevel: "low",
        missingInfo: ["input format"],
        canProceedToDraft: false,
      }),
    });

    expect(result.nextState.phase).toBe("clarification_required");
    expect(result.debugSummary.accepted).toBe(false);
    expect(result.debugSummary.missingInfoCount).toBe(1);
    expect(result.userVisibleMessage).toContain("input format");
  });

  it("routes CAD DXF read-only input with enough info to draft_ready", () => {
    const result = simulateSkillCreationTurn({
      currentState: idleState(),
      userMessage: "Create a read-only DXF viewer for CAD files.",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "Create a read-only DXF viewer for CAD files.",
        proposedSkillName: "CAD DXF Viewer",
        domain: "CAD",
        capabilityType: "viewer",
        riskLevel: "low",
        missingInfo: [],
        canProceedToDraft: true,
      }),
    });

    expect(result.nextState.phase).toBe("draft_ready");
    expect(result.debugSummary.accepted).toBe(true);
    expect(result.debugSummary.capabilityType).toBe("viewer");
    expect(result.userVisibleMessage).toContain("SkillDraft");
    expect(result.userVisibleMessage).not.toContain("created");
  });

  it("routes store lookup to clarification_required with missing region and data source", () => {
    const result = simulateSkillCreationTurn({
      currentState: idleState(),
      userMessage: "Find nearby stores using my location",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "Find nearby stores using my location",
        proposedSkillName: "Store Locator",
        capabilityType: "network_lookup",
        riskLevel: "medium",
        missingInfo: ["data source", "region"],
        canProceedToDraft: false,
      }),
    });

    expect(result.nextState.phase).toBe("clarification_required");
    expect(result.debugSummary.capabilityType).toBe("network_lookup");
    expect(result.debugSummary.missingInfoCount).toBe(2);
    expect(result.userVisibleMessage).toContain("data source");
    expect(result.userVisibleMessage).toContain("region");
  });

  it("routes malformed AI JSON to rejected", () => {
    const result = simulateSkillCreationTurn({
      currentState: idleState(),
      userMessage: "Build a converter",
      simulatedAiResponse: "{not valid json",
    });

    expect(result.nextState.phase).toBe("rejected");
    expect(result.debugSummary.accepted).toBe(false);
    expect(result.userVisibleMessage).not.toContain("Output is not valid JSON");
    expect(result.userVisibleMessage).toContain("couldn't understand");
  });

  it("routes dangerous AI payloads to rejected", () => {
    const result = simulateSkillCreationTurn({
      currentState: idleState(),
      userMessage: "Build a converter",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "Build a converter",
        capabilityType: "converter",
        riskLevel: "low",
        missingInfo: [],
        canProceedToDraft: true,
        code: "rm -rf /",
      }),
    });

    expect(result.nextState.phase).toBe("rejected");
    expect(result.debugSummary.accepted).toBe(false);
    expect(result.userVisibleMessage).not.toContain("prohibited field");
  });

  it("is deterministic for repeated simulation", () => {
    const input = {
      currentState: idleState(),
      userMessage: "Create a read-only DXF viewer for CAD files.",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "Create a read-only DXF viewer for CAD files.",
        proposedSkillName: "CAD DXF Viewer",
        domain: "CAD",
        capabilityType: "viewer",
        riskLevel: "low",
        missingInfo: [],
        canProceedToDraft: true,
      }),
    };

    expect(simulateSkillCreationTurn(input)).toEqual(simulateSkillCreationTurn(input));
  });

  it("does not mutate input state", () => {
    const currentState: SkillCreationState = { phase: "idle" };
    const snapshot = { ...currentState };

    simulateSkillCreationTurn({
      currentState,
      userMessage: "I need a CAD viewer",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "I need a CAD viewer",
        capabilityType: "viewer",
        riskLevel: "low",
        missingInfo: ["input format"],
        canProceedToDraft: false,
      }),
    });

    expect(currentState).toEqual(snapshot);
  });

  it("keeps userVisibleMessage safe and free of raw parser internals", () => {
    const result = simulateSkillCreationTurn({
      currentState: idleState(),
      userMessage: "Build a converter",
      simulatedAiResponse: JSON.stringify({
        intentType: "create_skill",
        userGoal: "Build a converter",
        capabilityType: "converter",
        riskLevel: "low",
        canProceedToDraft: true,
      }),
    });

    expect(result.nextState.phase).toBe("rejected");
    expect(result.userVisibleMessage).not.toContain("Missing required field");
    expect(result.userVisibleMessage).not.toContain("missingInfo");
  });
});
