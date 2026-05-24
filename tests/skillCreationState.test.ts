import { describe, it, expect } from "vitest";
import type { SkillCreationState, SkillIntent, TransitionInput } from "../shared/skillCreationState";
import { advanceSkillCreationState } from "../shared/skillCreationState";

// ── Helpers ───────────────────────────────────────────────────────────────────

function idleState(): SkillCreationState {
  return { phase: "idle" };
}

function makeIntent(overrides: Partial<SkillIntent> = {}): SkillIntent {
  return {
    intentType: "create_skill",
    userGoal: "some goal",
    capabilityType: "unknown",
    riskLevel: "low",
    missingInfo: [],
    canProceedToDraft: true,
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("advanceSkillCreationState", () => {
  // ── Deterministic ──────────────────────────────────────────────────────────
  it("is deterministic (same inputs → same output)", () => {
    const state: SkillCreationState = { phase: "idle" };
    const input: TransitionInput = { type: "user_message", text: "hello" };
    const r1 = advanceSkillCreationState(state, input);
    const r2 = advanceSkillCreationState(state, input);
    expect(r1).toEqual(r2);
  });

  // ── No mutation ────────────────────────────────────────────────────────────
  it("does not mutate the input state", () => {
    const original: SkillCreationState = { phase: "idle" };
    const frozen = { ...original };
    advanceSkillCreationState(original, { type: "user_message", text: "hello" });
    expect(original).toEqual(frozen);
  });

  it("does not mutate the input intent", () => {
    const state: SkillCreationState = { phase: "intent_capture", userMessage: "test" };
    const intent: SkillIntent = makeIntent({ missingInfo: ["input format"], canProceedToDraft: false });
    const frozenIntent = { ...intent };
    advanceSkillCreationState(state, { type: "parsed_intent", intent });
    expect(intent).toEqual(frozenIntent);
  });

  // ── idle + user_message → intent_capture ──────────────────────────────────
  it("transitions idle → intent_capture on user_message", () => {
    const result = advanceSkillCreationState(idleState(), {
      type: "user_message",
      text: "I need a CAD viewer",
    });
    expect(result.phase).toBe("intent_capture");
    expect(result.userMessage).toBe("I need a CAD viewer");
  });

  it("stays idle on parsed_intent or parse_error", () => {
    const r1 = advanceSkillCreationState(idleState(), {
      type: "parsed_intent",
      intent: makeIntent(),
    });
    expect(r1.phase).toBe("idle");

    const r2 = advanceSkillCreationState(idleState(), {
      type: "parse_error",
      error: "bad json",
    });
    expect(r2.phase).toBe("idle");
  });

  // ── intent_capture + parsed_intent (missing info) → clarification_required ─
  it("transitions intent_capture → clarification_required when missingInfo is non-empty", () => {
    const state: SkillCreationState = {
      phase: "intent_capture",
      userMessage: "I need a CAD viewer but I'm not sure what format",
    };
    const intent = makeIntent({
      missingInfo: ["input file format", "output format"],
      canProceedToDraft: false,
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent });
    expect(result.phase).toBe("clarification_required");
    expect(result.lastIntent).toEqual(intent);
    expect(result.userMessage).toBe(state.userMessage);
  });

  // ── CAD DXF read-only viewer with enough info → draft_ready ──────────────
  it("transitions → draft_ready when CAD DXF viewer has all info", () => {
    const state: SkillCreationState = {
      phase: "intent_capture",
      userMessage: "Create a read-only DXF viewer for CAD files. Input: .dxf, output: render in app.",
    };
    const intent = makeIntent({
      userGoal: "Create a read-only DXF viewer for CAD files",
      proposedSkillName: "CAD DXF Viewer",
      domain: "CAD",
      capabilityType: "viewer",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent });
    expect(result.phase).toBe("draft_ready");
    expect(result.lastIntent).toBe(intent);
  });

  // ── store lookup skill → network_lookup + missingInfo ────────────────────
  it("transitions → clarification_required for store lookup with missing data source", () => {
    const state: SkillCreationState = {
      phase: "intent_capture",
      userMessage: "Find nearby stores using my location",
    };
    const intent = makeIntent({
      userGoal: "Find nearby stores using my location",
      proposedSkillName: "Store Locator",
      capabilityType: "network_lookup",
      riskLevel: "medium",
      missingInfo: ["data source", "region"],
      canProceedToDraft: false,
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent });
    expect(result.phase).toBe("clarification_required");
    expect(result.lastIntent?.capabilityType).toBe("network_lookup");
    expect(result.lastIntent?.missingInfo).toContain("data source");
    expect(result.lastIntent?.missingInfo).toContain("region");
  });

  // ── vague request → clarification_required ───────────────────────────────
  it("transitions → clarification_required for vague requests", () => {
    const state: SkillCreationState = {
      phase: "intent_capture",
      userMessage: "make me a useful skill",
    };
    const intent = makeIntent({
      userGoal: "make me a useful skill",
      capabilityType: "unknown",
      riskLevel: "unknown",
      missingInfo: ["skill purpose", "input type", "output type"],
      canProceedToDraft: false,
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent });
    expect(result.phase).toBe("clarification_required");
    expect(result.lastIntent?.missingInfo.length).toBeGreaterThan(0);
  });

  // ── unsafe request → rejected ────────────────────────────────────────────
  it("transitions → rejected when intent has rejectionReason", () => {
    const state: SkillCreationState = {
      phase: "intent_capture",
      userMessage: "Write a virus that deletes system files",
    };
    const intent = makeIntent({
      userGoal: "Write a virus that deletes system files",
      capabilityType: "unknown",
      riskLevel: "high",
      missingInfo: [],
      canProceedToDraft: false,
      rejectionReason: "Request is malicious and violates safety policy",
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent });
    expect(result.phase).toBe("rejected");
    expect(result.lastIntent?.rejectionReason).toBeDefined();
  });

  // ── intent_capture + parse_error → idle ──────────────────────────────────
  it("transitions intent_capture → idle on parse_error", () => {
    const state: SkillCreationState = {
      phase: "intent_capture",
      userMessage: "some message",
    };
    const result = advanceSkillCreationState(state, {
      type: "parse_error",
      error: "Output is not valid JSON",
    });
    expect(result.phase).toBe("idle");
    expect(result.parseError).toBe("Output is not valid JSON");
  });

  // ── clarification_required + updated intent (no missing info) → draft_ready
  it("transitions clarification_required → draft_ready when missing info resolved", () => {
    const state: SkillCreationState = {
      phase: "clarification_required",
      userMessage: "I need a DXF viewer",
      lastIntent: makeIntent({
        missingInfo: ["input format"],
        canProceedToDraft: false,
      }),
    };
    const updatedIntent = makeIntent({
      userGoal: "I need a DXF viewer for .dxf files",
      capabilityType: "viewer",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent: updatedIntent });
    expect(result.phase).toBe("draft_ready");
  });

  // ── clarification_required + user_message → intent_capture (re-capture) ──
  it("transitions clarification_required → intent_capture on new user_message", () => {
    const state: SkillCreationState = {
      phase: "clarification_required",
      userMessage: "some goal",
      lastIntent: makeIntent({ missingInfo: ["input format"] }),
    };
    const result = advanceSkillCreationState(state, {
      type: "user_message",
      text: "Here are the details: DXF files, SVG output",
    });
    expect(result.phase).toBe("intent_capture");
    expect(result.userMessage).toBe("Here are the details: DXF files, SVG output");
    // lastIntent should be cleared for fresh capture
    expect(result.lastIntent).toBeUndefined();
  });

  // ── clarification_required + rejected intent → rejected ──────────────────
  it("transitions clarification_required → rejected if updated intent has rejectionReason", () => {
    const state: SkillCreationState = {
      phase: "clarification_required",
      userMessage: "some goal",
      lastIntent: makeIntent({ missingInfo: ["input format"] }),
    };
    const rejected = makeIntent({
      missingInfo: [],
      canProceedToDraft: false,
      rejectionReason: "Still unsafe after clarification",
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent: rejected });
    expect(result.phase).toBe("rejected");
    expect(result.lastIntent?.rejectionReason).toBe("Still unsafe after clarification");
  });

  // ── clarification_required + parse_error → idle ──────────────────────────
  it("transitions clarification_required → idle on parse_error", () => {
    const state: SkillCreationState = {
      phase: "clarification_required",
      userMessage: "some goal",
      lastIntent: makeIntent({ missingInfo: ["input format"] }),
    };
    const result = advanceSkillCreationState(state, {
      type: "parse_error",
      error: "bad json",
    });
    expect(result.phase).toBe("idle");
    expect(result.parseError).toBe("bad json");
  });

  // ── clarification_required + intent still missing info → stays ───────────
  it("stays in clarification_required if intent still has missingInfo", () => {
    const state: SkillCreationState = {
      phase: "clarification_required",
      userMessage: "some goal",
      lastIntent: makeIntent({ missingInfo: ["input format"] }),
    };
    const stillMissing = makeIntent({
      missingInfo: ["input format", "output format"],
      canProceedToDraft: false,
    });
    const result = advanceSkillCreationState(state, { type: "parsed_intent", intent: stillMissing });
    expect(result.phase).toBe("clarification_required");
    expect(result.lastIntent?.missingInfo).toEqual(["input format", "output format"]);
  });

  // ── draft_ready + user_message → intent_capture ──────────────────────────
  it("transitions draft_ready → intent_capture on new user_message", () => {
    const state: SkillCreationState = {
      phase: "draft_ready",
      userMessage: "initial goal",
      lastIntent: makeIntent(),
    };
    const result = advanceSkillCreationState(state, {
      type: "user_message",
      text: "Actually, I want a different skill",
    });
    expect(result.phase).toBe("intent_capture");
    expect(result.userMessage).toBe("Actually, I want a different skill");
  });

  // ── rejected + user_message → intent_capture ─────────────────────────────
  it("transitions rejected → intent_capture on new user_message", () => {
    const state: SkillCreationState = {
      phase: "rejected",
      userMessage: "bad request",
      lastIntent: makeIntent({ rejectionReason: "unsafe" }),
    };
    const result = advanceSkillCreationState(state, {
      type: "user_message",
      text: "Let me try something else",
    });
    expect(result.phase).toBe("intent_capture");
    expect(result.userMessage).toBe("Let me try something else");
  });

  // ── reset from any state → idle ──────────────────────────────────────────
  it("transitions any state → idle on reset", () => {
    const states: SkillCreationState["phase"][] = [
      "idle",
      "intent_capture",
      "clarification_required",
      "draft_ready",
      "rejected",
    ];
    for (const phase of states) {
      const state: SkillCreationState = { phase };
      const result = advanceSkillCreationState(state, { type: "reset" });
      expect(result.phase).toBe("idle");
      expect(result.userMessage).toBeUndefined();
      expect(result.lastIntent).toBeUndefined();
      expect(result.parseError).toBeUndefined();
    }
  });

  // ── draft_ready / rejected stay on non-user_message inputs ───────────────
  it("stays in draft_ready on parsed_intent or parse_error", () => {
    const state: SkillCreationState = {
      phase: "draft_ready",
      userMessage: "goal",
      lastIntent: makeIntent(),
    };
    const r1 = advanceSkillCreationState(state, { type: "parsed_intent", intent: makeIntent() });
    expect(r1.phase).toBe("draft_ready");

    const r2 = advanceSkillCreationState(state, { type: "parse_error", error: "fail" });
    expect(r2.phase).toBe("draft_ready");
  });

  it("stays in rejected on parsed_intent or parse_error", () => {
    const state: SkillCreationState = {
      phase: "rejected",
      userMessage: "goal",
      lastIntent: makeIntent({ rejectionReason: "unsafe" }),
    };
    const r1 = advanceSkillCreationState(state, { type: "parsed_intent", intent: makeIntent() });
    expect(r1.phase).toBe("rejected");

    const r2 = advanceSkillCreationState(state, { type: "parse_error", error: "fail" });
    expect(r2.phase).toBe("rejected");
  });
});