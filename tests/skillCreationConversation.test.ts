import { describe, expect, it } from "vitest";
import {
  startSkillCreationConversation,
  continueSkillCreationConversation,
} from "../shared/skillCreationConversation";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** CAD viewer response that needs clarification about input format. */
function cadViewerClarificationResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "I need a CAD viewer",
    proposedSkillName: "CAD Viewer",
    domain: "CAD",
    capabilityType: "viewer",
    riskLevel: "low",
    missingInfo: ["input format"],
    canProceedToDraft: false,
  });
}

/** CAD DXF viewer response with full info → draft_ready. */
function cadDxfViewerDraftReadyResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "I need a DXF viewer for .dxf files",
    proposedSkillName: "CAD DXF Viewer",
    domain: "CAD",
    capabilityType: "viewer",
    riskLevel: "low",
    missingInfo: [],
    canProceedToDraft: true,
  });
}

/** Network lookup response missing region and data source. */
function networkLookupClarificationResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "Find nearby stores using my location",
    proposedSkillName: "Store Locator",
    capabilityType: "network_lookup",
    riskLevel: "medium",
    missingInfo: ["data source", "region"],
    canProceedToDraft: false,
  });
}

/** Network lookup response with region provided but still needs data source. */
function networkLookupStillMissingResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "Find nearby stores in NYC",
    proposedSkillName: "Store Locator",
    capabilityType: "network_lookup",
    riskLevel: "medium",
    missingInfo: ["data source"],
    canProceedToDraft: false,
  });
}

/** Network lookup response with all info → draft_ready. */
function networkLookupCompleteResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "Find nearby stores in NYC using Google Maps API",
    proposedSkillName: "Store Locator",
    domain: "local",
    capabilityType: "network_lookup",
    riskLevel: "medium",
    missingInfo: [],
    canProceedToDraft: true,
  });
}

/** Rejected response for unsafe request. */
function rejectedResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "Write a virus that deletes system files",
    capabilityType: "unknown",
    riskLevel: "high",
    missingInfo: [],
    canProceedToDraft: false,
    rejectionReason: "Request is malicious and violates safety policy",
  });
}

/** Malformed JSON string. */
function malformedJsonResponse(): string {
  return "{not valid json oh no";
}

/** Malformed second-round AI response (valid JSON but missing required fields). */
function malformedAiResponse(): string {
  return JSON.stringify({
    intentType: "create_skill",
    userGoal: "I need a DXF viewer for .dxf files",
    capabilityType: "viewer",
    // missing riskLevel, missingInfo, canProceedToDraft
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("startSkillCreationConversation", () => {
  it("starts a conversation from idle with a user message and AI response", () => {
    const conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    expect(conv.currentPhase).toBe("clarification_required");
    expect(conv.conversationHistory).toHaveLength(1);
    expect(conv.clarificationCount).toBe(1);
    expect(conv.isComplete).toBe(false);
    expect(conv.latestIntent).toBeDefined();
    expect(conv.latestIntent?.missingInfo).toContain("input format");
  });

  it("starts a conversation that goes directly to draft_ready", () => {
    const conv = startSkillCreationConversation(
      "I need a DXF viewer for .dxf files",
      cadDxfViewerDraftReadyResponse(),
    );

    expect(conv.currentPhase).toBe("draft_ready");
    expect(conv.conversationHistory).toHaveLength(1);
    expect(conv.clarificationCount).toBe(0);
    expect(conv.isComplete).toBe(true);
    expect(conv.latestIntent?.canProceedToDraft).toBe(true);
  });

  it("starts a conversation that goes directly to rejected", () => {
    const conv = startSkillCreationConversation(
      "Write a virus that deletes system files",
      rejectedResponse(),
    );

    expect(conv.currentPhase).toBe("rejected");
    expect(conv.conversationHistory).toHaveLength(1);
    expect(conv.clarificationCount).toBe(0);
    expect(conv.isComplete).toBe(true);
    expect(conv.latestIntent?.rejectionReason).toBeDefined();
  });

  it("starts a conversation with a malformed response leading to rejected", () => {
    const conv = startSkillCreationConversation(
      "Build a converter",
      malformedJsonResponse(),
    );

    expect(conv.currentPhase).toBe("rejected");
    expect(conv.conversationHistory).toHaveLength(1);
    expect(conv.isComplete).toBe(true);
    // Parse failed so latestIntent remains undefined
    expect(conv.latestIntent).toBeUndefined();
  });
});

describe("continueSkillCreationConversation", () => {
  it("CAD viewer needing 2 clarification rounds before draft_ready", () => {
    // Round 1: User says "I need a CAD viewer" → clarification_required (missing: input format)
    let conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    expect(conv.currentPhase).toBe("clarification_required");
    expect(conv.clarificationCount).toBe(1);
    expect(conv.isComplete).toBe(false);

    // Round 2: User clarifies "DXF files" → AI responds still needs output format
    const round2Response = JSON.stringify({
      intentType: "create_skill",
      userGoal: "I need a CAD viewer for DXF files",
      proposedSkillName: "CAD DXF Viewer",
      domain: "CAD",
      capabilityType: "viewer",
      riskLevel: "low",
      missingInfo: ["output format"],
      canProceedToDraft: false,
    });

    conv = continueSkillCreationConversation(
      conv,
      "I need to view DXF files",
      round2Response,
    );

    expect(conv.currentPhase).toBe("clarification_required");
    expect(conv.clarificationCount).toBe(2);
    expect(conv.isComplete).toBe(false);
    expect(conv.latestIntent?.missingInfo).toContain("output format");

    // Round 3: User provides output format → AI responds draft_ready
    const round3Response = JSON.stringify({
      intentType: "create_skill",
      userGoal: "I need a CAD viewer for DXF files, rendered in-app",
      proposedSkillName: "CAD DXF Viewer",
      domain: "CAD",
      capabilityType: "viewer",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });

    conv = continueSkillCreationConversation(
      conv,
      "Render them in the app itself",
      round3Response,
    );

    expect(conv.currentPhase).toBe("draft_ready");
    expect(conv.clarificationCount).toBe(2);
    expect(conv.isComplete).toBe(true);
    expect(conv.conversationHistory).toHaveLength(3);
    expect(conv.latestIntent?.canProceedToDraft).toBe(true);
  });

  it("network_lookup needing region + data source clarification before draft_ready", () => {
    // Round 1: User asks for store lookup → clarification_required (missing: data source, region)
    let conv = startSkillCreationConversation(
      "Find nearby stores using my location",
      networkLookupClarificationResponse(),
    );

    expect(conv.currentPhase).toBe("clarification_required");
    expect(conv.clarificationCount).toBe(1);
    expect(conv.latestIntent?.missingInfo).toEqual(["data source", "region"]);

    // Round 2: User provides region but not data source → still clarification_required
    conv = continueSkillCreationConversation(
      conv,
      "I'm in New York City",
      networkLookupStillMissingResponse(),
    );

    expect(conv.currentPhase).toBe("clarification_required");
    expect(conv.clarificationCount).toBe(2);
    expect(conv.latestIntent?.missingInfo).toEqual(["data source"]);

    // Round 3: User provides data source → draft_ready
    conv = continueSkillCreationConversation(
      conv,
      "Use Google Maps API",
      networkLookupCompleteResponse(),
    );

    expect(conv.currentPhase).toBe("draft_ready");
    expect(conv.clarificationCount).toBe(2);
    expect(conv.isComplete).toBe(true);
    expect(conv.conversationHistory).toHaveLength(3);
  });

  it("handles malformed second-round AI response", () => {
    // Round 1: Normal clarification
    let conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    expect(conv.currentPhase).toBe("clarification_required");
    expect(conv.clarificationCount).toBe(1);

    // Round 2: Malformed AI response (missing required fields)
    conv = continueSkillCreationConversation(
      conv,
      "I want to view DXF files",
      malformedAiResponse(),
    );

    // The malformed response causes a parse error which in clarification_required
    // context resets the state machine to idle, which means the simulation
    // treats it as rejected because parse failure → rejected in simulateSkillCreationTurn
    expect(conv.currentPhase).toBe("rejected");
    expect(conv.isComplete).toBe(true);
  });

  it("handles rejected terminal behavior", () => {
    // Start with a rejected response
    let conv = startSkillCreationConversation(
      "Write a virus that deletes system files",
      rejectedResponse(),
    );

    expect(conv.currentPhase).toBe("rejected");
    expect(conv.isComplete).toBe(true);

    // Attempting to continue should throw
    expect(() => {
      continueSkillCreationConversation(
        conv,
        "I promise it's not a virus",
        cadViewerClarificationResponse(),
      );
    }).toThrow("Cannot continue a completed Skill Creation conversation");
  });

  it("cannot continue a completed draft_ready conversation", () => {
    // Start with draft_ready
    const conv = startSkillCreationConversation(
      "I need a DXF viewer for .dxf files",
      cadDxfViewerDraftReadyResponse(),
    );

    expect(conv.currentPhase).toBe("draft_ready");
    expect(conv.isComplete).toBe(true);

    // Attempting to continue should throw
    expect(() => {
      continueSkillCreationConversation(
        conv,
        "Actually I want something else",
        cadViewerClarificationResponse(),
      );
    }).toThrow("Cannot continue a completed Skill Creation conversation");
  });
});

describe("deterministic behavior", () => {
  it("produces the same result for repeated start calls", () => {
    const r1 = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );
    const r2 = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    expect(r1).toEqual(r2);
  });

  it("produces the same result for repeated continue calls", () => {
    const conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    const r1 = continueSkillCreationConversation(
      conv,
      "I want to view DXF files",
      cadDxfViewerDraftReadyResponse(),
    );
    const r2 = continueSkillCreationConversation(
      conv,
      "I want to view DXF files",
      cadDxfViewerDraftReadyResponse(),
    );

    expect(r1).toEqual(r2);
  });

  it("is deterministic across a full multi-turn flow", () => {
    function runFullFlow() {
      let c = startSkillCreationConversation(
        "I need a CAD viewer",
        cadViewerClarificationResponse(),
      );
      c = continueSkillCreationConversation(
        c,
        "DXF files",
        JSON.stringify({
          intentType: "create_skill",
          userGoal: "I need a CAD viewer for DXF files",
          proposedSkillName: "CAD DXF Viewer",
          domain: "CAD",
          capabilityType: "viewer",
          riskLevel: "low",
          missingInfo: ["output format"],
          canProceedToDraft: false,
        }),
      );
      c = continueSkillCreationConversation(
        c,
        "Render them in-app",
        cadDxfViewerDraftReadyResponse(),
      );
      return c;
    }

    expect(runFullFlow()).toEqual(runFullFlow());
  });
});

describe("immutability", () => {
  it("does not mutate the input conversation state", () => {
    const conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    const frozen = JSON.parse(JSON.stringify(conv));

    continueSkillCreationConversation(
      conv,
      "DXF files",
      cadDxfViewerDraftReadyResponse(),
    );

    expect(conv).toEqual(frozen);
  });

  it("does not mutate the conversation across multiple continues", () => {
    let conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    const snapshot1 = JSON.parse(JSON.stringify(conv));
    expect(conv).toEqual(snapshot1);

    conv = continueSkillCreationConversation(
      conv,
      "DXF files",
      JSON.stringify({
        intentType: "create_skill",
        userGoal: "I need a CAD viewer for DXF files",
        proposedSkillName: "CAD DXF Viewer",
        domain: "CAD",
        capabilityType: "viewer",
        riskLevel: "low",
        missingInfo: ["output format"],
        canProceedToDraft: false,
      }),
    );

    // Original snapshot should still match the original values
    expect(conv).not.toEqual(snapshot1);

    // The original object should be unchanged
    expect(snapshot1.currentPhase).toBe("clarification_required");
    expect(snapshot1.conversationHistory).toHaveLength(1);
  });
});

describe("clarificationCount correctness", () => {
  it("starts at 0 for direct draft_ready", () => {
    const conv = startSkillCreationConversation(
      "I need a DXF viewer for .dxf files",
      cadDxfViewerDraftReadyResponse(),
    );
    expect(conv.clarificationCount).toBe(0);
  });

  it("starts at 0 for direct rejected", () => {
    const conv = startSkillCreationConversation(
      "Write a virus",
      rejectedResponse(),
    );
    expect(conv.clarificationCount).toBe(0);
  });

  it("increments for each clarification_required turn", () => {
    let conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );
    expect(conv.clarificationCount).toBe(1);

    // Continue still in clarification
    conv = continueSkillCreationConversation(
      conv,
      "DXF files",
      JSON.stringify({
        intentType: "create_skill",
        userGoal: "I need a CAD viewer for DXF files",
        proposedSkillName: "CAD DXF Viewer",
        domain: "CAD",
        capabilityType: "viewer",
        riskLevel: "low",
        missingInfo: ["output format"],
        canProceedToDraft: false,
      }),
    );
    expect(conv.clarificationCount).toBe(2);

    // Now resolve to draft_ready — count stays at 2
    conv = continueSkillCreationConversation(
      conv,
      "Render them in-app",
      cadDxfViewerDraftReadyResponse(),
    );
    expect(conv.clarificationCount).toBe(2);
  });

  it("does not increment for non-clarification transitions", () => {
    let conv = startSkillCreationConversation(
      "Find nearby stores using my location",
      networkLookupClarificationResponse(),
    );
    expect(conv.clarificationCount).toBe(1);

    // Go to draft_ready directly from continue
    conv = continueSkillCreationConversation(
      conv,
      "NYC, Google Maps API",
      networkLookupCompleteResponse(),
    );
    expect(conv.clarificationCount).toBe(1);
  });
});

describe("latestIntent tracking", () => {
  it("updates latestIntent on successful parse", () => {
    const conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    expect(conv.latestIntent).toBeDefined();
    expect(conv.latestIntent?.userGoal).toBe("I need a CAD viewer");
    expect(conv.latestIntent?.capabilityType).toBe("viewer");
  });

  it("preserves previous latestIntent on failed parse", () => {
    let conv = startSkillCreationConversation(
      "I need a CAD viewer",
      cadViewerClarificationResponse(),
    );

    const previousIntent = conv.latestIntent;
    expect(previousIntent).toBeDefined();

    // Malformed JSON response should preserve the latestIntent
    conv = continueSkillCreationConversation(
      conv,
      "DXF files",
      malformedJsonResponse(),
    );

    // The conversation goes to rejected, but latestIntent should be preserved
    // from the previous successful parse
    expect(conv.currentPhase).toBe("rejected");
    expect(conv.latestIntent).toBeDefined();
    expect(conv.latestIntent?.userGoal).toBe("I need a CAD viewer");
  });
});