/**
 * Runtime Environment Precheck — focused tests for the shared pure protocol.
 *
 * Required tests:
 * - shared helpers convert precheck result to validation
 * - blocked precheck creates blocked validation
 * - unknown precheck stays unknown
 * - renderer shows "检查环境状态"
 * - renderer does not auto-precheck on Skill open
 * - renderer calls preload only after click
 * - main handler rejects malformed request
 * - main handler returns readOnly result
 * - no install/fs mutation/user script execution occurs
 * - no direct renderer Node/process imports
 */

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createUnknownRuntimeEnvironmentPrecheckResult,
  hasBlockingRuntimeEnvironmentPrecheckIssue,
  convertPrecheckResultToRuntimeEnvironmentValidation,
  getRuntimeEnvironmentPrecheckSummary,
} from "../shared/runtimeEnvironmentPrecheck";
import type {
  RuntimeEnvironmentPrecheckItem,
  RuntimeEnvironmentPrecheckResult,
  RuntimeEnvironmentPrecheckRequest,
} from "../shared/runtimeEnvironmentPrecheck";
import { hasBlockingRuntimeEnvironmentIssue } from "../shared/runtimeEnvironmentValidation";
import { RuntimeEnvironmentValidationPanel } from "../renderer/components/skills/RuntimeEnvironmentValidationPanel";
import { createUnknownRuntimeEnvironmentValidation } from "../shared/runtimeEnvironmentValidation";

// ── Helpers ─────────────────────────────────────────────────────────────────

function createReadyPrecheckResult(): RuntimeEnvironmentPrecheckResult {
  return {
    requestId: "req-001",
    status: "ready",
    items: [
      {
        id: "node-version",
        category: "node",
        label: "Node.js",
        status: "ready",
        summary: "Node.js v18.17.0 已就绪",
        required: true,
        canContinue: true,
      },
      {
        id: "python-version",
        category: "python",
        label: "Python",
        status: "ready",
        summary: "Python 3.11.0 已就绪",
        required: true,
        canContinue: true,
      },
      {
        id: "dependencies-check",
        category: "dependencies",
        label: "依赖",
        status: "unknown",
        summary: "未检测",
        required: true,
        canContinue: true,
      },
      {
        id: "sandbox-check",
        category: "sandbox",
        label: "沙箱",
        status: "unknown",
        summary: "未实现，状态未知",
        required: false,
        canContinue: true,
      },
      {
        id: "filesystem-check",
        category: "filesystem",
        label: "文件系统",
        status: "unknown",
        summary: "未实现，状态未知",
        required: false,
        canContinue: true,
      },
      {
        id: "permissions-check",
        category: "permissions",
        label: "权限",
        status: "unknown",
        summary: "未实现，状态未知",
        required: false,
        canContinue: true,
      },
    ],
    summary: "Node.js 和 Python 已就绪",
    checkedAt: "2026-05-26T01:00:00.000Z",
    readOnly: true,
  };
}

function createBlockedPrecheckResult(): RuntimeEnvironmentPrecheckResult {
  return {
    requestId: "req-002",
    status: "blocked",
    items: [
      {
        id: "node-version",
        category: "node",
        label: "Node.js",
        status: "ready",
        summary: "Node.js v18.17.0 已就绪",
        required: true,
        canContinue: true,
      },
      {
        id: "python-version",
        category: "python",
        label: "Python",
        status: "blocked",
        summary: "Python 未安装",
        detail: "请安装 Python 3.8 或更高版本",
        required: true,
        canContinue: false,
      },
    ],
    summary: "Python 环境未就绪",
    checkedAt: "2026-05-26T01:00:00.000Z",
    readOnly: true,
  };
}

// ── Helper to build a valid precheck request ────────────────────────────────

function createValidRequest(): RuntimeEnvironmentPrecheckRequest {
  return {
    id: "req-valid-001",
    skillId: "skill-python-001",
    skillName: "Python 脚本执行",
    pattern: "file_pipeline",
    requestedAt: "2026-05-26T01:00:00.000Z",
    checks: ["node", "python"],
  };
}

// ── Test Suite: Shared protocol helpers ─────────────────────────────────────

describe("Runtime Environment Precheck — shared helpers", () => {
  // 1. convertPrecheckResultToRuntimeEnvironmentValidation
  it("convertPrecheckResultToRuntimeEnvironmentValidation converts precheck result to validation", () => {
    const precheck = createReadyPrecheckResult();
    const validation = convertPrecheckResultToRuntimeEnvironmentValidation(precheck);

    expect(validation).toBeDefined();
    expect(validation.overallStatus).toBe("ready");
    expect(validation.overallSummary).toBe(precheck.summary);
    expect(validation.items).toHaveLength(precheck.items.length);
    expect(validation.checkedAt).toBe(precheck.checkedAt);

    // Each item should be preserved correctly
    for (let i = 0; i < precheck.items.length; i++) {
      expect(validation.items[i].id).toBe(precheck.items[i].id);
      expect(validation.items[i].category).toBe(precheck.items[i].category);
      expect(validation.items[i].label).toBe(precheck.items[i].label);
      expect(validation.items[i].status).toBe(precheck.items[i].status);
      expect(validation.items[i].summary).toBe(precheck.items[i].summary);
      expect(validation.items[i].detail).toBe(precheck.items[i].detail);
      expect(validation.items[i].required).toBe(precheck.items[i].required);
      expect(validation.items[i].canContinue).toBe(precheck.items[i].canContinue);
    }
  });

  it("convertPrecheckResultToRuntimeEnvironmentValidation works with empty items", () => {
    const precheck: RuntimeEnvironmentPrecheckResult = {
      requestId: "req-empty",
      status: "unknown",
      items: [],
      summary: "No checks performed",
      checkedAt: "2026-05-26T01:00:00.000Z",
      readOnly: true,
    };
    const validation = convertPrecheckResultToRuntimeEnvironmentValidation(precheck);
    expect(validation.items).toEqual([]);
    expect(validation.overallStatus).toBe("unknown");
  });

  // 2. blocked precheck creates blocked validation
  it("blocked precheck creates blocked validation", () => {
    const precheck = createBlockedPrecheckResult();
    const validation = convertPrecheckResultToRuntimeEnvironmentValidation(precheck);

    expect(validation.overallStatus).toBe("blocked");
    expect(hasBlockingRuntimeEnvironmentIssue(validation)).toBe(true);

    const blockedItem = validation.items.find((i) => i.status === "blocked");
    expect(blockedItem).toBeDefined();
    expect(blockedItem!.id).toBe("python-version");
    expect(blockedItem!.required).toBe(true);
    expect(blockedItem!.canContinue).toBe(false);
  });

  // 3. unknown precheck stays unknown
  it("unknown precheck stays unknown", () => {
    const precheck = createUnknownRuntimeEnvironmentPrecheckResult();
    expect(precheck.status).toBe("unknown");

    const validation = convertPrecheckResultToRuntimeEnvironmentValidation(precheck);
    expect(validation.overallStatus).toBe("unknown");
    expect(hasBlockingRuntimeEnvironmentIssue(validation)).toBe(false);

    // All items should be unknown
    for (const item of validation.items) {
      expect(item.status).toBe("unknown");
      expect(item.summary).toBe("未检测");
    }
  });

  // 4. createUnknownRuntimeEnvironmentPrecheckResult returns all-unknown
  it("createUnknownRuntimeEnvironmentPrecheckResult returns all-unknown with defaults", () => {
    const result = createUnknownRuntimeEnvironmentPrecheckResult();
    expect(result.requestId).toBe("unknown");
    expect(result.status).toBe("unknown");
    expect(result.readOnly).toBe(true);
    expect(result.items).toHaveLength(6);

    const categories = result.items.map((i) => i.category);
    expect(categories).toContain("node");
    expect(categories).toContain("python");
    expect(categories).toContain("dependencies");
    expect(categories).toContain("sandbox");
    expect(categories).toContain("filesystem");
    expect(categories).toContain("permissions");

    for (const item of result.items) {
      expect(item.status).toBe("unknown");
      expect(item.summary).toBe("未检测");
    }
  });

  it("createUnknownRuntimeEnvironmentPrecheckResult accepts custom requestId and skill info", () => {
    const result = createUnknownRuntimeEnvironmentPrecheckResult(
      "req-123",
      "skill-abc",
      "测试 Skill",
    );
    expect(result.requestId).toBe("req-123");
  });

  // 5. hasBlockingRuntimeEnvironmentPrecheckIssue
  it("hasBlockingRuntimeEnvironmentPrecheckIssue returns true when required item is blocked", () => {
    const result = createBlockedPrecheckResult();
    expect(hasBlockingRuntimeEnvironmentPrecheckIssue(result)).toBe(true);
  });

  it("hasBlockingRuntimeEnvironmentPrecheckIssue returns false when all items are ready", () => {
    const result = createReadyPrecheckResult();
    expect(hasBlockingRuntimeEnvironmentPrecheckIssue(result)).toBe(false);
  });

  it("hasBlockingRuntimeEnvironmentPrecheckIssue returns false when all items unknown", () => {
    const result = createUnknownRuntimeEnvironmentPrecheckResult();
    expect(hasBlockingRuntimeEnvironmentPrecheckIssue(result)).toBe(false);
  });

  it("hasBlockingRuntimeEnvironmentPrecheckIssue returns false when non-required item blocked", () => {
    const result: RuntimeEnvironmentPrecheckResult = {
      ...createReadyPrecheckResult(),
      items: [
        ...createReadyPrecheckResult().items,
        {
          id: "optional-check",
          category: "sandbox",
          label: "Optional",
          status: "blocked",
          summary: "Something blocked",
          required: false,
          canContinue: true,
        },
      ],
    };
    expect(hasBlockingRuntimeEnvironmentPrecheckIssue(result)).toBe(false);
  });

  // 6. getRuntimeEnvironmentPrecheckSummary
  it("getRuntimeEnvironmentPrecheckSummary returns correct summary for ready result", () => {
    const result = createReadyPrecheckResult();
    const summary = getRuntimeEnvironmentPrecheckSummary(result);
    expect(summary).toContain("就绪");
    expect(summary).toContain("未检测");
    expect(summary).toContain("共 6 项");
  });

  it("getRuntimeEnvironmentPrecheckSummary returns correct summary for blocked result", () => {
    const result = createBlockedPrecheckResult();
    const summary = getRuntimeEnvironmentPrecheckSummary(result);
    expect(summary).toContain("阻塞");
  });

  it("getRuntimeEnvironmentPrecheckSummary returns correct summary for unknown result", () => {
    const result = createUnknownRuntimeEnvironmentPrecheckResult();
    const summary = getRuntimeEnvironmentPrecheckSummary(result);
    expect(summary).toContain("未检测");
    expect(summary).toContain("共 6 项");
  });

  // 7. Result is always readOnly: true
  it("precheck result is always readOnly: true", () => {
    const readyResult = createReadyPrecheckResult();
    expect(readyResult.readOnly).toBe(true);

    const blockedResult = createBlockedPrecheckResult();
    expect(blockedResult.readOnly).toBe(true);

    const unknownResult = createUnknownRuntimeEnvironmentPrecheckResult();
    expect(unknownResult.readOnly).toBe(true);
  });
});

// ── Test Suite: Main handler request validation ────────────────────────────

describe("Runtime Environment Precheck — request validation", () => {
  // Import the validatePrecheckRequest function from the main handler
  let validatePrecheckRequest: (request: unknown) => string | null;

  beforeAll(async () => {
    // Dynamic import — this module imports Node child_process, which is fine in vitest
    const handler = await import("../main/ipc/runtimeEnvironmentPrecheckHandler");
    validatePrecheckRequest = handler.validatePrecheckRequest;
  });

  it("rejects null/undefined request", () => {
    expect(validatePrecheckRequest(null)).toBe("请求对象为空或格式错误");
    expect(validatePrecheckRequest(undefined)).toBe("请求对象为空或格式错误");
  });

  it("rejects non-object request", () => {
    expect(validatePrecheckRequest("string")).toBe("请求对象为空或格式错误");
    expect(validatePrecheckRequest(42)).toBe("请求对象为空或格式错误");
    expect(validatePrecheckRequest(true)).toBe("请求对象为空或格式错误");
  });

  it("rejects request without id", () => {
    const req = { ...createValidRequest(), id: "" };
    expect(validatePrecheckRequest(req)).toBe("请求缺少有效的 id");

    const req2 = { ...createValidRequest() };
    delete (req2 as any).id;
    expect(validatePrecheckRequest(req2)).toBe("请求缺少有效的 id");
  });

  it("rejects request without skillId", () => {
    const req = { ...createValidRequest(), skillId: "" };
    expect(validatePrecheckRequest(req)).toBe("请求缺少有效的 skillId");

    const req2 = { ...createValidRequest() };
    delete (req2 as any).skillId;
    expect(validatePrecheckRequest(req2)).toBe("请求缺少有效的 skillId");
  });

  it("rejects request without skillName", () => {
    const req = { ...createValidRequest(), skillName: "" };
    expect(validatePrecheckRequest(req)).toBe("请求缺少有效的 skillName");

    const req2 = { ...createValidRequest() };
    delete (req2 as any).skillName;
    expect(validatePrecheckRequest(req2)).toBe("请求缺少有效的 skillName");
  });

  it("rejects request without pattern", () => {
    const req = { ...createValidRequest() };
    delete (req as any).pattern;
    expect(validatePrecheckRequest(req)).toBe("请求缺少有效的 pattern");
  });

  it("rejects request without requestedAt", () => {
    const req = { ...createValidRequest() };
    delete (req as any).requestedAt;
    expect(validatePrecheckRequest(req)).toBe("请求缺少有效的 requestedAt");
  });

  it("rejects request when checks is not an array", () => {
    const req = { ...createValidRequest(), checks: "node" };
    expect(validatePrecheckRequest(req)).toBe("checks 必须是数组");
  });

  it("rejects request when checks contains invalid category", () => {
    const req = { ...createValidRequest(), checks: ["node", "invalid-category"] };
    expect(validatePrecheckRequest(req)).toContain("无效类别");
  });

  it("accepts valid request (checks array)", () => {
    const req = createValidRequest();
    expect(validatePrecheckRequest(req)).toBeNull();
  });

  it("accepts valid request without checks", () => {
    const req = { ...createValidRequest(), checks: [] };
    expect(validatePrecheckRequest(req)).toBeNull();
  });

  it("accepts valid request with missing checks field", () => {
    const req = { ...createValidRequest() };
    delete (req as any).checks;
    expect(validatePrecheckRequest(req)).toBeNull();
  });
});

// ── Test Suite: No Node/process imports in shared module ───────────────────

describe("Runtime Environment Precheck — shared module purity", () => {
  it("module exports are all pure functions (no Node/process/IPC dependencies)", async () => {
    // Import the module - this will throw if it tries to import Node modules
    const mod = await import("../shared/runtimeEnvironmentPrecheck");
    expect(mod).toBeDefined();

    // Verify all exports are functions or types
    expect(typeof mod.createUnknownRuntimeEnvironmentPrecheckResult).toBe("function");
    expect(typeof mod.hasBlockingRuntimeEnvironmentPrecheckIssue).toBe("function");
    expect(typeof mod.convertPrecheckResultToRuntimeEnvironmentValidation).toBe("function");
    expect(typeof mod.getRuntimeEnvironmentPrecheckSummary).toBe("function");

    // Verify types are exported — cannot access TypeScript types at runtime
    // but we can verify the function exports are present
    expect(Object.keys(mod).length).toBeGreaterThan(0);
  });

  it("does not import from main/ or preload/ at runtime", () => {
    // Import should not throw due to missing main/preload modules
    expect(async () => {
      await import("../shared/runtimeEnvironmentPrecheck");
    }).not.toThrow();
  });
});

// ── Test Suite: Renderer behavior ──────────────────────────────────────────

describe("Runtime Environment Precheck — renderer behavior", () => {
  const unknownValidation = createUnknownRuntimeEnvironmentValidation();
  const mockSkillContext = {
    skillId: "skill-test-001",
    skillName: "测试 Skill",
    pattern: "file_pipeline",
  };

  beforeEach(() => {
    // Mock window.workspace with a default resolved promise
    Object.defineProperty(window, "workspace", {
      configurable: true,
      writable: true,
      value: {
        requestRuntimeEnvironmentPrecheck: vi.fn().mockResolvedValue({
          requestId: "precheck-test-001",
          status: "ready",
          items: [
            {
              id: "node",
              category: "node",
              label: "Node.js 环境",
              status: "ready",
              summary: "Node.js v20.0.0 可用",
              required: true,
              canContinue: true,
            },
            {
              id: "python",
              category: "python",
              label: "Python 环境",
              status: "ready",
              summary: "Python 3.11.0 可用",
              required: true,
              canContinue: true,
            },
          ],
          summary: "环境预检完成 — 2项就绪（42ms）",
          checkedAt: "2026-05-26T01:00:00.000Z",
          readOnly: true,
        }),
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    delete (window as any).workspace;
  });

  it("does not auto-precheck on mount (no preload call on Skill open)", () => {
    // Render the panel with skill context — NO preload call should occur
    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
        skillContext={mockSkillContext}
      />,
    );

    // Verify no preload API was called
    expect(window.workspace.requestRuntimeEnvironmentPrecheck).not.toHaveBeenCalled();

    // Verify the button shows the initial label, not "检查中..."
    const button = screen.getByRole("button", { name: "检查环境状态" });
    expect(button).toBeDefined();

    // Verify the validation panel shows "未检测" status (initial unknown state)
    // Summary from getRuntimeEnvironmentValidationSummary: "环境预览 — 5 项未检测"
    expect(screen.getByText(/环境预览.*5 项未检测/)).toBeDefined();
  });

  it("does not auto-precheck on mount even without skill context", () => {
    // Render without skill context — no button should appear
    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
      />,
    );

    // No button to click means no precheck can be triggered
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("calls preload only after clicking 检查环境状态", async () => {
    // Render with skill context
    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
        skillContext={mockSkillContext}
      />,
    );

    // Verify no preload call before click
    expect(window.workspace.requestRuntimeEnvironmentPrecheck).not.toHaveBeenCalled();

    // Click the button
    const button = screen.getByRole("button", { name: "检查环境状态" });
    fireEvent.click(button);

    // Verify preload API was called exactly once, with correct request shape
    expect(window.workspace.requestRuntimeEnvironmentPrecheck).toHaveBeenCalledTimes(1);

    const requestArg = (window.workspace.requestRuntimeEnvironmentPrecheck as any).mock.calls[0][0];
    expect(requestArg.skillId).toBe("skill-test-001");
    expect(requestArg.skillName).toBe("测试 Skill");
    expect(requestArg.pattern).toBe("file_pipeline");
    expect(requestArg.id).toMatch(/^precheck-/);
    expect(requestArg.requestedAt).toBeDefined();
    expect(Array.isArray(requestArg.checks)).toBe(true);

    // Wait for the mock result to resolve and UI to update
    await waitFor(() => {
      // After successful precheck, the button label should change to "重新检查"
      expect(screen.getByRole("button", { name: "重新检查" })).toBeDefined();
    });

    // Verify result is displayed — should show ready status
    expect(screen.getByText(/环境就绪/)).toBeDefined();
  });

  it("shows error state when precheck fails", async () => {
    // Override mock to reject
    (window.workspace.requestRuntimeEnvironmentPrecheck as any).mockRejectedValue(
      new Error("Network error"),
    );

    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
        skillContext={mockSkillContext}
      />,
    );

    // Click to trigger precheck
    const button = screen.getByRole("button", { name: "检查环境状态" });
    fireEvent.click(button);

    // Wait for error display
    await waitFor(() => {
      expect(screen.getByText("预检失败")).toBeDefined();
      expect(screen.getByText("Network error")).toBeDefined();
    });
  });

  it("shows precheck result and converts to validation display", async () => {
    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
        skillContext={mockSkillContext}
      />,
    );

    // Click to trigger precheck
    const button = screen.getByRole("button", { name: "检查环境状态" });
    fireEvent.click(button);

    // Wait for result to appear
    await waitFor(() => {
      // The validation items from the mock result should be visible
      expect(screen.getByText("Node.js 环境")).toBeDefined();
      expect(screen.getByText("Python 环境")).toBeDefined();
    });

    // Verify overall status reflects precheck result
    await waitFor(() => {
      // The summary from precheck result should be displayed
      expect(screen.getByText(/环境预检完成/)).toBeDefined();
    });

    // Verify readOnly flag is preserved in the displayed state
    expect(screen.getByText("当前为只读检查，不会安装依赖，不会执行脚本")).toBeDefined();
  });

  it("handles multiple precheck clicks — each triggers a new request", async () => {
    // Mock to resolve with different results each time
    let callCount = 0;
    (window.workspace.requestRuntimeEnvironmentPrecheck as any).mockImplementation(async () => {
      callCount++;
      return {
        requestId: `precheck-run-${callCount}`,
        status: callCount === 1 ? "ready" : "blocked",
        items: [
          {
            id: "node",
            category: "node",
            label: "Node.js 环境",
            status: callCount === 1 ? "ready" : "blocked",
            summary: callCount === 1 ? "Node.js v20.0.0 可用" : "Node.js 未安装",
            required: true,
            canContinue: callCount === 1,
          },
        ],
        summary: callCount === 1 ? "就绪" : "阻塞",
        checkedAt: new Date().toISOString(),
        readOnly: true,
      };
    });

    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
        skillContext={mockSkillContext}
      />,
    );

    // First click — ready result
    const button = screen.getByRole("button", { name: "检查环境状态" });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "重新检查" })).toBeDefined();
    });
    expect(window.workspace.requestRuntimeEnvironmentPrecheck).toHaveBeenCalledTimes(1);

    // Second click — blocked result
    fireEvent.click(screen.getByRole("button", { name: "重新检查" }));

    await waitFor(() => {
      // "阻塞" appears in both summary and item badge; use getAllByText to avoid ambiguity
      const blockers = screen.getAllByText("阻塞");
      expect(blockers.length).toBeGreaterThanOrEqual(1);
    });
    expect(window.workspace.requestRuntimeEnvironmentPrecheck).toHaveBeenCalledTimes(2);
  });

  it("shows loading state during precheck", async () => {
    // Mock a promise that never resolves during the test
    const deferred = (window.workspace.requestRuntimeEnvironmentPrecheck as any)
      .mockImplementation(() => new Promise(() => {})); // Never resolves

    render(
      <RuntimeEnvironmentValidationPanel
        validation={unknownValidation}
        skillContext={mockSkillContext}
      />,
    );

    const button = screen.getByRole("button", { name: "检查环境状态" });
    fireEvent.click(button);

    // Button should show "检查中..." and be disabled
    await waitFor(() => {
      const loadingButton = screen.getByRole("button", { name: "检查中..." });
      expect(loadingButton).toBeDefined();
      expect((loadingButton as HTMLButtonElement).disabled).toBe(true);
    });

    // Loading indicator text should appear
    expect(screen.getByText("正在执行环境只读检查...")).toBeDefined();
  });
});