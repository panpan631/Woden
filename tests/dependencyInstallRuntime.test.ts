/**
 * tests/dependencyInstallRuntime.test.ts — Dependency Install Runtime Protocol Tests
 *
 * Tests for shared/dependencyInstallRuntime.ts:
 * 1. creates a ready runtime request from confirmed install confirmation candidates
 * 2. rejects empty candidates
 * 3. rejects unsupported package manager
 * 4. rejects missing gateDecisionId
 * 5. rejects duplicate candidate ids
 * 6. confirms no command/shell/args/executable fields exist in serialized request/result
 * 7. marks recovery_required when verification fails
 * 8. does not import Node APIs or execution modules
 *
 * Plus additional coverage:
 * - createDependencyInstallRuntimeResult succeeds when all verified
 * - validates source values
 * - rejects missing confirmationId
 * - validates package manager values
 * - requiresDependencyInstallRecovery returns true/false appropriately
 * - forbidden fields on request itself
 * - pure module verification
 */

import { describe, it, expect } from "vitest";
import type {
  DependencyInstallRuntimeCandidate,
  DependencyInstallRuntimeRequest,
  DependencyInstallRuntimeResult,
  DependencyInstallVerificationResult,
  DependencyInstallRuntimeRequestInput,
} from "../shared/dependencyInstallRuntime";
import {
  createDependencyInstallRuntimeRequest,
  validateDependencyInstallRuntimeRequest,
  createDependencyInstallRuntimeResult,
  requiresDependencyInstallRecovery,
  isValidDependencyInstallRuntimeSource,
  isValidDependencyInstallRuntimePackageManager,
} from "../shared/dependencyInstallRuntime";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeCandidate(
  overrides?: Partial<DependencyInstallRuntimeCandidate>,
): DependencyInstallRuntimeCandidate {
  return {
    id: "candidate-001",
    packageName: "pandas",
    packageManager: "pip",
    reason: "Need pandas for data processing",
    sourceConfirmationId: "conf-001",
    sourceCandidateId: "req-001",
    ...overrides,
  };
}

function makeRequestInput(
  overrides?: Partial<DependencyInstallRuntimeRequestInput>,
): DependencyInstallRuntimeRequestInput {
  return {
    id: "install-request-001",
    source: "confirmed_install_confirmation",
    gateDecisionId: "gate-decision-001",
    confirmationId: "conf-001",
    candidates: [makeCandidate()],
    ...overrides,
  };
}

function makeFullRequest(
  overrides?: Partial<DependencyInstallRuntimeRequest>,
): DependencyInstallRuntimeRequest {
  return {
    id: "install-request-001",
    status: "ready",
    source: "confirmed_install_confirmation",
    gateDecisionId: "gate-decision-001",
    confirmationId: "conf-001",
    candidates: [makeCandidate()],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeVerificationResult(
  overrides?: Partial<DependencyInstallVerificationResult>,
): DependencyInstallVerificationResult {
  return {
    candidateId: "candidate-001",
    packageName: "pandas",
    packageManager: "pip",
    verified: true,
    message: "pandas 2.2.0 is installed",
    ...overrides,
  };
}

// ── Tests ───────────────────────────────────────────────────────────────────

describe("Dependency Install Runtime Protocol", () => {
  // ── Test 1: creates a ready runtime request ───────────────────────────────
  it("creates a ready runtime request from confirmed install confirmation candidates", () => {
    const input = makeRequestInput();
    const request = createDependencyInstallRuntimeRequest(input);

    expect(request.id).toBe("install-request-001");
    expect(request.status).toBe("ready");
    expect(request.source).toBe("confirmed_install_confirmation");
    expect(request.gateDecisionId).toBe("gate-decision-001");
    expect(request.confirmationId).toBe("conf-001");
    expect(request.candidates).toHaveLength(1);
    expect(request.candidates[0].packageName).toBe("pandas");
    expect(request.candidates[0].packageManager).toBe("pip");
    expect(request.createdAt).toBeDefined();
    expect(typeof request.createdAt).toBe("string");

    // Validate passes
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(true);
  });

  // ── Test 2: rejects empty candidates ──────────────────────────────────────
  it("rejects empty candidates", () => {
    const request = makeFullRequest({ candidates: [] });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toBe("candidates must not be empty");
  });

  // ── Test 3: rejects unsupported package manager ──────────────────────────
  it("rejects unsupported package manager", () => {
    const request = makeFullRequest({
      candidates: [
        makeCandidate({ packageManager: "gem" as any }),
      ],
    });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("Unsupported package manager");
    expect(validation.reason).toContain("gem");
  });

  // ── Test 4: rejects missing gateDecisionId ────────────────────────────────
  it("rejects missing gateDecisionId", () => {
    const request = makeFullRequest({ gateDecisionId: "" });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toBe("gateDecisionId is required");
  });

  // ── Test 5: rejects duplicate candidate ids ──────────────────────────────
  it("rejects duplicate candidate ids", () => {
    const request = makeFullRequest({
      candidates: [
        makeCandidate({ id: "dup-001", packageName: "pandas" }),
        makeCandidate({ id: "dup-001", packageName: "numpy" }),
      ],
    });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toBe("candidate ids must be unique");
  });

  // ── Test 6: confirms no command/shell/args/executable fields ──────────────
  it("confirms no command/shell/args/executable fields exist in serialized request/result", () => {
    // Create a valid request
    const input = makeRequestInput();
    const request = createDependencyInstallRuntimeRequest(input);

    // Serialize and verify no forbidden fields
    const serializedRequest = JSON.stringify(request);
    expect(serializedRequest).not.toContain("command");
    expect(serializedRequest).not.toContain("shell");
    expect(serializedRequest).not.toContain("args");
    expect(serializedRequest).not.toContain("executable");

    // Create a result
    const result = createDependencyInstallRuntimeResult({
      requestId: request.id,
      installedCandidateIds: ["candidate-001"],
      failedCandidateIds: [],
      verificationResults: [
        makeVerificationResult({ verified: true }),
      ],
    });

    // Serialize and verify no forbidden fields
    const serializedResult = JSON.stringify(result);
    expect(serializedResult).not.toContain("command");
    expect(serializedResult).not.toContain("shell");
    expect(serializedResult).not.toContain("args");
    expect(serializedResult).not.toContain("executable");
  });

  // ── Test 7: marks recovery_required when verification fails ──────────────
  it("marks recovery_required when verification fails", () => {
    const result = createDependencyInstallRuntimeResult({
      requestId: "install-request-001",
      installedCandidateIds: [],
      failedCandidateIds: ["candidate-001"],
      verificationResults: [
        makeVerificationResult({ verified: false, message: "Installation failed: network error" }),
      ],
      recoveryMessage: "Please check your network connection and try again",
    });

    expect(result.status).toBe("recovery_required");
    expect(result.installedCandidateIds).toEqual([]);
    expect(result.failedCandidateIds).toEqual(["candidate-001"]);
    expect(result.verificationResults[0].verified).toBe(false);
    expect(result.recoveryMessage).toBe("Please check your network connection and try again");

    // requiresDependencyInstallRecovery returns true
    expect(requiresDependencyInstallRecovery(result)).toBe(true);
  });

  // ── Test 8: does not import Node APIs or execution modules ────────────────
  it("does not import Node APIs or execution modules", async () => {
    const content = (
      await import("../shared/dependencyInstallRuntime?raw")
    ).default as string;
    // No Node built-in references
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
    expect(content).not.toContain("child_process");
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    // No main/preload imports
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    // No IPC
    expect(content).not.toContain("ipc");
    // No runtime execution engine imports
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    // No shell commands
    expect(content).not.toContain("pip install");
    expect(content).not.toContain("npm install");
  });

  // ── Extra: creates succeeded result when all verified ─────────────────────
  it("creates succeeded result when all verified", () => {
    const result = createDependencyInstallRuntimeResult({
      requestId: "install-request-001",
      installedCandidateIds: ["candidate-001", "candidate-002"],
      failedCandidateIds: [],
      verificationResults: [
        makeVerificationResult({
          candidateId: "candidate-001",
          packageName: "pandas",
          verified: true,
          message: "pandas 2.2.0 is installed",
        }),
        makeVerificationResult({
          candidateId: "candidate-002",
          packageName: "numpy",
          verified: true,
          message: "numpy 1.26.0 is installed",
        }),
      ],
    });

    expect(result.status).toBe("succeeded");
    expect(result.installedCandidateIds).toEqual(["candidate-001", "candidate-002"]);
    expect(result.failedCandidateIds).toEqual([]);
    expect(result.verificationResults).toHaveLength(2);
    expect(result.recoveryMessage).toBeUndefined();

    // requiresDependencyInstallRecovery returns false
    expect(requiresDependencyInstallRecovery(result)).toBe(false);
  });

  // ── Extra: validates source values ────────────────────────────────────────
  it("validates source values", () => {
    expect(isValidDependencyInstallRuntimeSource("confirmed_install_confirmation")).toBe(true);
    expect(isValidDependencyInstallRuntimeSource("gate_approved_runtime_flow")).toBe(true);
    expect(isValidDependencyInstallRuntimeSource("unknown")).toBe(false);
    expect(isValidDependencyInstallRuntimeSource("")).toBe(false);
    expect(isValidDependencyInstallRuntimeSource("renderer_button_click")).toBe(false);
  });

  // ── Extra: rejects invalid source ─────────────────────────────────────────
  it("rejects invalid source", () => {
    const request = makeFullRequest({ source: "renderer_button_click" as any });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("Source must be");
  });

  // ── Extra: rejects missing confirmationId ─────────────────────────────────
  it("rejects missing confirmationId", () => {
    const request = makeFullRequest({ confirmationId: "" });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toBe("confirmationId is required");
  });

  // ── Extra: validates package manager values ──────────────────────────────
  it("validates package manager values", () => {
    expect(isValidDependencyInstallRuntimePackageManager("pip")).toBe(true);
    expect(isValidDependencyInstallRuntimePackageManager("npm")).toBe(true);
    expect(isValidDependencyInstallRuntimePackageManager("pnpm")).toBe(false);
    expect(isValidDependencyInstallRuntimePackageManager("yarn")).toBe(false);
    expect(isValidDependencyInstallRuntimePackageManager("gem")).toBe(false);
    expect(isValidDependencyInstallRuntimePackageManager("")).toBe(false);
  });

  // ── Extra: requiresDependencyInstallRecovery returns false for succeeded ──
  it("requiresDependencyInstallRecovery returns false for succeeded", () => {
    const result: DependencyInstallRuntimeResult = {
      requestId: "install-request-001",
      status: "succeeded",
      installedCandidateIds: ["candidate-001"],
      failedCandidateIds: [],
      verificationResults: [
        makeVerificationResult({ verified: true }),
      ],
    };
    expect(requiresDependencyInstallRecovery(result)).toBe(false);
  });

  it("requiresDependencyInstallRecovery returns false for blocked", () => {
    const result: DependencyInstallRuntimeResult = {
      requestId: "install-request-001",
      status: "blocked",
      installedCandidateIds: [],
      failedCandidateIds: [],
      verificationResults: [],
    };
    expect(requiresDependencyInstallRecovery(result)).toBe(false);
  });

  it("requiresDependencyInstallRecovery returns false for failed", () => {
    const result: DependencyInstallRuntimeResult = {
      requestId: "install-request-001",
      status: "failed",
      installedCandidateIds: [],
      failedCandidateIds: ["candidate-001"],
      verificationResults: [
        makeVerificationResult({ verified: false }),
      ],
    };
    expect(requiresDependencyInstallRecovery(result)).toBe(false);
  });

  // ── Extra: forbidden fields on candidate at runtime ───────────────────────
  it("rejects candidate with command field", () => {
    const request = makeFullRequest({
      candidates: [
        {
          ...makeCandidate({ id: "bad-candidate" }),
          command: "pip install pandas",
        } as any,
      ],
    });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("command");
  });

  it("rejects candidate with shell field", () => {
    const request = makeFullRequest({
      candidates: [
        {
          ...makeCandidate({ id: "bad-candidate" }),
          shell: "/bin/bash",
        } as any,
      ],
    });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("shell");
  });

  it("rejects candidate with args field", () => {
    const request = makeFullRequest({
      candidates: [
        {
          ...makeCandidate({ id: "bad-candidate" }),
          args: ["--no-cache-dir"],
        } as any,
      ],
    });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("args");
  });

  it("rejects candidate with executable field", () => {
    const request = makeFullRequest({
      candidates: [
        {
          ...makeCandidate({ id: "bad-candidate" }),
          executable: "/usr/bin/pip3",
        } as any,
      ],
    });
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("executable");
  });

  // ── Extra: forbidden fields on request itself ─────────────────────────────
  it("rejects request with command field", () => {
    const request: any = {
      ...makeFullRequest(),
      command: "pip install pandas",
    };
    const validation = validateDependencyInstallRuntimeRequest(request);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain("command");
  });

  // ── Extra: creates recovery_required when verification has failures ───────
  it("creates recovery_required when verification has failures", () => {
    const result = createDependencyInstallRuntimeResult({
      requestId: "install-request-001",
      installedCandidateIds: [],
      failedCandidateIds: [],
      verificationResults: [
        makeVerificationResult({ verified: false, message: "Version mismatch" }),
      ],
    });
    expect(result.status).toBe("recovery_required");
  });

  // ── Extra: empty verification results with no failures creates failed ─────
  it("creates failed when no verification results and no failures", () => {
    const result = createDependencyInstallRuntimeResult({
      requestId: "install-request-001",
      installedCandidateIds: [],
      failedCandidateIds: [],
      verificationResults: [],
    });
    expect(result.status).toBe("failed");
  });

  // ── Extra: recoveryMessage is undefined when not recovery_required ────────
  it("recoveryMessage is undefined when status is not recovery_required", () => {
    const result = createDependencyInstallRuntimeResult({
      requestId: "install-request-001",
      installedCandidateIds: ["candidate-001"],
      failedCandidateIds: [],
      verificationResults: [
        makeVerificationResult({ verified: true }),
      ],
      recoveryMessage: "This should be dropped",
    });
    expect(result.status).toBe("succeeded");
    expect(result.recoveryMessage).toBeUndefined();
  });

  // ── Extra: candidates list is copied, not referenced ──────────────────────
  it("creates request with a copy of candidates array", () => {
    const candidates = [makeCandidate()];
    const input = makeRequestInput({ candidates });
    const request = createDependencyInstallRuntimeRequest(input);

    // Mutating original should not affect request
    candidates.push(makeCandidate({ id: "candidate-002", packageName: "numpy" }));
    expect(request.candidates).toHaveLength(1);
  });

  // ── Extra: export list verification ───────────────────────────────────────
  it("exports expected pure functions", () => {
    const functions = [
      createDependencyInstallRuntimeRequest,
      validateDependencyInstallRuntimeRequest,
      createDependencyInstallRuntimeResult,
      requiresDependencyInstallRecovery,
      isValidDependencyInstallRuntimeSource,
      isValidDependencyInstallRuntimePackageManager,
    ];
    expect(functions.every((f) => typeof f === "function")).toBe(true);
    expect(functions.length).toBe(6);
  });
});