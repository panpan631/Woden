/**
 * Tests for Runtime Boundary Guard Types (shared/runtimeBoundaries.ts)
 *
 * These tests verify the boundary invariant assertions are correct:
 * - Layer → authority mapping is correct
 * - Assertion functions throw/not-throw as expected
 * - Protocol artifact consumer verification works
 * - Skill classification is correct
 * - Workspace reference guard is correct
 */
import { describe, it, expect } from "vitest";
import {
  assertNoExecutionAuthority,
  assertHasPreviewAuthority,
  assertHasConfirmedAuthority,
  getLayerAuthority,
  verifyArtifactConsumer,
  classifySkillExecutionKind,
  verifyNoExecutionAuthorityFromReference,
} from "../shared/runtimeBoundaries";

import type { RuntimeBoundaryLayer, ExecutionAuthority, ProtocolArtifact } from "../shared/runtimeBoundaries";

// ── Layer → Authority Mapping ────────────────────────────────────────────

describe("Runtime Boundary Layer Authority Mapping", () => {
  const expectedMappings: Array<[RuntimeBoundaryLayer, ExecutionAuthority]> = [
    ["runtime", "full"],
    ["main", "confirmed"],
    ["renderer", "preview"],
    ["skill", "none"],
    ["workspace", "none"],
    ["shared", "none"],
    ["preload", "none"],
    ["database", "none"],
  ];

  for (const [layer, expectedAuthority] of expectedMappings) {
    it(`maps layer "${layer}" to authority "${expectedAuthority}"`, () => {
      expect(getLayerAuthority(layer)).toBe(expectedAuthority);
    });
  }
});

// ── Assertion Functions ──────────────────────────────────────────────────

describe("Runtime Boundary Assertions", () => {
  describe("assertNoExecutionAuthority", () => {
    const layersWithAuthority: RuntimeBoundaryLayer[] = [
      "runtime",
      "main",
      "renderer",
    ];
    const layersWithoutAuthority: RuntimeBoundaryLayer[] = [
      "skill",
      "workspace",
      "shared",
      "preload",
      "database",
    ];

    for (const layer of layersWithoutAuthority) {
      it(`does NOT throw for layer "${layer}" (no authority)`, () => {
        expect(() => assertNoExecutionAuthority(layer, "test action")).not.toThrow();
      });
    }

    for (const layer of layersWithAuthority) {
      it(`throws for layer "${layer}" (has authority)`, () => {
        expect(() => assertNoExecutionAuthority(layer, "test action")).toThrow(
          "[BoundaryViolation]"
        );
      });
    }
  });

  describe("assertHasPreviewAuthority", () => {
    const layersWithPreviewOrAbove: RuntimeBoundaryLayer[] = [
      "runtime",
      "main",
      "renderer",
    ];
    const layersWithoutAuthority: RuntimeBoundaryLayer[] = [
      "skill",
      "workspace",
      "shared",
      "preload",
      "database",
    ];

    for (const layer of layersWithPreviewOrAbove) {
      it(`does NOT throw for layer "${layer}" (has preview or above)`, () => {
        expect(() => assertHasPreviewAuthority(layer, "test action")).not.toThrow();
      });
    }

    for (const layer of layersWithoutAuthority) {
      it(`throws for layer "${layer}" (no authority)`, () => {
        expect(() => assertHasPreviewAuthority(layer, "test action")).toThrow(
          "[BoundaryViolation]"
        );
      });
    }
  });

  describe("assertHasConfirmedAuthority", () => {
    const layersWithConfirmedOrAbove: RuntimeBoundaryLayer[] = [
      "runtime",
      "main",
    ];
    const layersBelowConfirmed: RuntimeBoundaryLayer[] = [
      "renderer",
      "skill",
      "workspace",
      "shared",
      "preload",
      "database",
    ];

    for (const layer of layersWithConfirmedOrAbove) {
      it(`does NOT throw for layer "${layer}" (has confirmed or above)`, () => {
        expect(() => assertHasConfirmedAuthority(layer, "test action")).not.toThrow();
      });
    }

    for (const layer of layersBelowConfirmed) {
      it(`throws for layer "${layer}" (below confirmed)`, () => {
        expect(() => assertHasConfirmedAuthority(layer, "test action")).toThrow(
          "[BoundaryViolation]"
        );
      });
    }
  });
});

// ── Protocol Artifact Consumer Verification ─────────────────────────────

describe("Protocol Artifact Consumer Verification", () => {
  it("accepts artifacts where consumer is runtime", () => {
    const artifact: ProtocolArtifact<string, "renderer"> = {
      data: "preview-data",
      producer: "renderer",
      consumer: "runtime",
      description: "Preview data for execution",
    };
    expect(verifyArtifactConsumer(artifact)).toBe(true);
  });

  it("accepts artifacts where consumer is main", () => {
    const artifact: ProtocolArtifact<string, "renderer"> = {
      data: "preview-data",
      producer: "renderer",
      consumer: "main",
      description: "Preview data for IPC",
    };
    expect(verifyArtifactConsumer(artifact)).toBe(true);
  });

  it("rejects artifacts where producer and consumer are the same", () => {
    const artifact: ProtocolArtifact<string, "renderer"> = {
      data: "some-data",
      producer: "renderer",
      consumer: "renderer",
      description: "Self-consuming artifact",
    };
    expect(verifyArtifactConsumer(artifact)).toBe(false);
  });

  it("rejects artifacts where consumer is a non-execution layer", () => {
    const artifact: ProtocolArtifact<string, "runtime"> = {
      data: "runtime-plan",
      producer: "runtime",
      consumer: "shared",
      description: "RuntimePlan consumed by shared layer",
    };
    expect(verifyArtifactConsumer(artifact)).toBe(false);
  });
});

// ── Skill Classification ─────────────────────────────────────────────────

describe("Skill Execution Kind Classification", () => {
  it('classifies interactive skill (no runtime binding) as "interactive"', () => {
    expect(classifySkillExecutionKind(false)).toBe("interactive");
  });

  it('classifies runtime skill (has runtime binding) as "runtime"', () => {
    expect(classifySkillExecutionKind(true)).toBe("runtime");
  });
});

// ── Workspace Reference Guard ───────────────────────────────────────────

describe("Workspace Reference Guard", () => {
  it("verifies that a workspace reference does not grant execution authority", () => {
    const ref = {
      workspaceId: "ws-1",
      skillId: "skill-1",
      grantsExecutionAuthority: false as const,
    };
    expect(verifyNoExecutionAuthorityFromReference(ref)).toBe(true);
  });

  it("would fail if grantsExecutionAuthority were true (compile-time invariant)", () => {
    // This test verifies the type constraint: grantsExecutionAuthority must be false.
    // The type literal `false` ensures it's impossible to have a reference with true.
    const ref = {
      workspaceId: "ws-2",
      skillId: "skill-2",
      grantsExecutionAuthority: false as const,
    };
    // At runtime we can only verify false — true is impossible by type
    expect(ref.grantsExecutionAuthority).toBe(false);
  });
});