import { describe, it, expect } from "vitest";
import { parseSkillIntentJson } from "../shared/skillCreationParser";

// ── Valid baseline input ──────────────────────────────────────────────────────

const VALID_INTENT_JSON = JSON.stringify({
  intentType: "create_skill",
  userGoal: "Build a CAD DXF to SVG converter",
  proposedSkillName: "DXF to SVG Converter",
  domain: "CAD",
  capabilityType: "converter",
  riskLevel: "low",
  missingInfo: [],
  canProceedToDraft: true,
});

describe("parseSkillIntentJson", () => {
  // ── Valid parse ─────────────────────────────────────────────────────────────
  it("parses valid JSON successfully", () => {
    const result = parseSkillIntentJson(VALID_INTENT_JSON);
    expect(result.success).toBe(true);
    expect(result.intent).toBeDefined();
    expect(result.intent!.intentType).toBe("create_skill");
    expect(result.intent!.userGoal).toBe("Build a CAD DXF to SVG converter");
    expect(result.intent!.proposedSkillName).toBe("DXF to SVG Converter");
    expect(result.intent!.domain).toBe("CAD");
    expect(result.intent!.capabilityType).toBe("converter");
    expect(result.intent!.riskLevel).toBe("low");
    expect(result.intent!.missingInfo).toEqual([]);
    expect(result.intent!.canProceedToDraft).toBe(true);
    expect(result.intent!.rejectionReason).toBeUndefined();
  });

  it("parses minimal valid JSON (only required fields)", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "Test skill",
      capabilityType: "unknown",
      riskLevel: "unknown",
      missingInfo: [],
      canProceedToDraft: false,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(true);
    expect(result.intent!.userGoal).toBe("Test skill");
    expect(result.intent!.proposedSkillName).toBeUndefined();
    expect(result.intent!.domain).toBeUndefined();
    expect(result.intent!.rejectionReason).toBeUndefined();
  });

  // ── Markdown fences ─────────────────────────────────────────────────────────
  it("parses JSON inside ```json fences", () => {
    const fenced = "```json\n" + VALID_INTENT_JSON + "\n```";
    const result = parseSkillIntentJson(fenced);
    expect(result.success).toBe(true);
    expect(result.intent).toBeDefined();
  });

  it("parses JSON inside ``` (untyped) fences", () => {
    const fenced = "```\n" + VALID_INTENT_JSON + "\n```";
    const result = parseSkillIntentJson(fenced);
    expect(result.success).toBe(true);
    expect(result.intent).toBeDefined();
  });

  it("rejects malformed fences (no closing)", () => {
    const fenced = "```json\n" + VALID_INTENT_JSON;
    const result = parseSkillIntentJson(fenced);
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  // ── Non-JSON ────────────────────────────────────────────────────────────────
  it("rejects non-JSON input", () => {
    const result = parseSkillIntentJson("this is not json");
    expect(result.success).toBe(false);
    expect(result.error).toContain("not valid JSON");
  });

  it("rejects JSON array", () => {
    const result = parseSkillIntentJson("[1, 2, 3]");
    expect(result.success).toBe(false);
    expect(result.error).toContain("object");
  });

  it("rejects JSON primitive", () => {
    const result = parseSkillIntentJson('"just a string"');
    expect(result.success).toBe(false);
    expect(result.error).toContain("object");
  });

  // ── Missing required fields ─────────────────────────────────────────────────
  it("rejects missing intentType", () => {
    const raw = JSON.stringify({
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("intentType");
  });

  it("rejects missing userGoal", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("userGoal");
  });

  it("rejects missing capabilityType", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("capabilityType");
  });

  it("rejects missing riskLevel", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("riskLevel");
  });

  it("rejects missing canProceedToDraft", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("canProceedToDraft");
  });

  it("rejects missing missingInfo", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      canProceedToDraft: false,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("missingInfo");
  });

  // ── Wrong types ─────────────────────────────────────────────────────────────
  it("rejects wrong intentType value", () => {
    const raw = JSON.stringify({
      intentType: "execute_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain('intentType must be "create_skill"');
  });

  it("rejects empty userGoal string", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("non-empty string");
  });

  it("rejects invalid capabilityType", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "invalid_type",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("capabilityType");
  });

  it("rejects invalid riskLevel", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "extreme",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("riskLevel");
  });

  it("rejects missingInfo that is not an array", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: "not an array",
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("missingInfo must be an array");
  });

  it("rejects canProceedToDraft that is not a boolean", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: "true",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("canProceedToDraft must be a boolean");
  });

  // ── missingInfo normalization ────────────────────────────────────────────────
  it("accepts missingInfo array of strings", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: ["input format", "output format"],
      canProceedToDraft: false,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(true);
    expect(result.intent!.missingInfo).toEqual(["input format", "output format"]);
  });

  it("rejects canProceedToDraft=true with non-empty missingInfo", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: ["input format"],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("missingInfo");
  });

  it("rejects canProceedToDraft=true with rejectionReason present", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      rejectionReason: "unsafe",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("rejectionReason");
  });

  it("rejects empty rejectionReason when the field is present", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "high",
      missingInfo: [],
      canProceedToDraft: false,
      rejectionReason: "   ",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("rejectionReason");
  });

  // ── Danger fields ───────────────────────────────────────────────────────────
  it("rejects JSON with a non-empty code field", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      code: "console.log('hacked')",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("code");
    expect(result.error).toContain("prohibited");
  });

  it("rejects JSON with a non-empty script field", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      script: "#!/bin/bash\nrm -rf /",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("script");
    expect(result.error).toContain("prohibited");
  });

  it("rejects JSON with a non-empty command field", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      command: "rm -rf /",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("command");
    expect(result.error).toContain("prohibited");
  });

  it("rejects JSON with a non-empty payload field", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      payload: "{ malicious: true }",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("payload");
  });

  it("rejects nested dangerous payload fields inside objects", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      meta: {
        command: "rm -rf /",
      },
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("command");
  });

  it("rejects nested dangerous payload fields inside arrays", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      steps: [
        {
          payload: "malicious",
        },
      ],
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("payload");
  });

  it("rejects dangerous top-level fields even when nested values are objects", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "unknown",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      code: {
        script: "rm -rf /",
      },
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("code");
  });

  // ── Rejection reason ────────────────────────────────────────────────────────
  it("parses rejectionReason when provided", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "Hack the system",
      capabilityType: "unknown",
      riskLevel: "high",
      missingInfo: [],
      canProceedToDraft: false,
      rejectionReason: "Request is unsafe",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(true);
    expect(result.intent!.rejectionReason).toBe("Request is unsafe");
    expect(result.intent!.canProceedToDraft).toBe(false);
  });

  it("rejects unknown extra top-level fields", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "converter",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      extraField: "unexpected",
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("extraField");
  });

  it("rejects object-valued optional scalar fields", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      proposedSkillName: { text: "bad" },
      capabilityType: "converter",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("proposedSkillName");
  });

  it("rejects array-valued optional scalar fields", () => {
    const raw = JSON.stringify({
      intentType: "create_skill",
      userGoal: "test",
      capabilityType: "converter",
      riskLevel: "low",
      missingInfo: [],
      canProceedToDraft: true,
      domain: ["CAD"],
    });
    const result = parseSkillIntentJson(raw);
    expect(result.success).toBe(false);
    expect(result.error).toContain("domain");
  });

  // ── Inline backtick fence ───────────────────────────────────────────────────
  it("strips inline single backticks wrapping JSON", () => {
    const inline = "`" + VALID_INTENT_JSON + "`";
    const result = parseSkillIntentJson(inline);
    expect(result.success).toBe(true);
    expect(result.intent).toBeDefined();
  });

  // ── Whitespace handling ─────────────────────────────────────────────────────
  it("handles leading/trailing whitespace", () => {
    const withWhitespace = "  \n  " + VALID_INTENT_JSON + "  \n  ";
    const result = parseSkillIntentJson(withWhitespace);
    expect(result.success).toBe(true);
    expect(result.intent).toBeDefined();
  });
});
