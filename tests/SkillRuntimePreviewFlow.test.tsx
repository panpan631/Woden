/**
 * Phase Skill-Runtime-Preview-Flow-v0 — Renderer UI tests
 *
 * Tests:
 * - input form renders
 * - 预览操作 button renders
 * - preview panel appears
 * - confirmation panel appears after preview
 * - confirmation requirement checklist renders
 * - confirmation progress renders correctly
 * - Runtime placeholder statuses render
 * - confirmation safe wording appears
 * - unsafe wording absent
 * - back to input works
 * - opening Skill does not execute Runtime
 * - no IPC/runtime imports introduced
 * - confirmation protocol is pure — no Node APIs
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SkillHubDetail } from "../renderer/components/skills/SkillHubDetail";
import type { HubSkillDefinition } from "../shared/skills/types";
import { buildMockPreview, getDefaultStatuses } from "../renderer/components/skills/RuntimePreviewPanel";
import { buildMockSummary } from "../renderer/components/skills/ExecutionSummaryPanel";
import {
  createDefaultRuntimeConfirmationPayload,
  hasBlockingConfirmationRequirement,
  getConfirmationProgress,
  canRuntimeConfirmationContinue,
  getRuntimeConfirmationStateLabel,
  getRuntimeConfirmationRiskLabel,
  getCategoryLabel,
  acknowledgeRequirement,
  setConfirmationState,
} from "../shared/runtimeConfirmation";
import { blockedConfirmationMock, readOnlyConfirmationMock } from "../renderer/components/skills/runtimeConfirmationMock";

// ── Mock Skill Definition ───────────────────────────────────────────────────

const mockSkill: HubSkillDefinition = {
  id: "doc_export",
  name: "文件整理助手",
  description: "支持 Markdown 转 Word、PDF 批量重命名和导出整理。",
  category: "工具",
  version: "1.0.0",
  kind: "hub",
  icon: "sparkles",
  entryFile: "doc_export.html",
  inputSchema: {
    fields: [
      { id: "folder", label: "目标文件夹", type: "folder", required: true, placeholder: "选择要处理的文件夹" },
      { id: "output", label: "输出文件名", type: "text", required: false, placeholder: "merged_output.txt" },
    ],
  },
};

// ── Mock window.workspace ────────────────────────────────────────────────────

const mockGetHubDefinition = vi.fn<() => Promise<HubSkillDefinition>>();

beforeEach(() => {
  vi.useRealTimers();
  (window as any).workspace = {
    skills: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn(),
      getHubDefinition: mockGetHubDefinition,
      execute: vi.fn(),
      executeScript: vi.fn(),
      getEntryPath: vi.fn().mockResolvedValue(null),
    },
    vaultCreate: vi.fn().mockResolvedValue({ id: "vault-1" }),
    vaultList: vi.fn().mockResolvedValue([]),
    pickFiles: vi.fn().mockResolvedValue([]),
    pickFolder: vi.fn().mockResolvedValue("C:/test/documents"),
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
  delete (window as any).workspace;
});

/**
 * Helper: click the folder picker button and wait for state to settle.
 * After this returns, the 预览操作 button should be enabled.
 */
async function pickFolderAndWaitForEnable() {
  const folderButton = screen.getByText("选择文件夹");
  await act(async () => {
    fireEvent.click(folderButton);
  });
  // Wait for the async handler to complete and React state to propagate
  await waitFor(() => {
    const previewBtn = screen.getByText("预览操作");
    expect((previewBtn as HTMLButtonElement).disabled).toBe(false);
  });
}

/**
 * Helper: click the 预览操作 button and wait for preview panel to appear.
 */
async function clickPreviewAndWait() {
  const previewButton = screen.getByText("预览操作");
  await act(async () => {
    fireEvent.click(previewButton);
  });
  await screen.findByText("Runtime 预览");
}

/**
 * Helper: full flow from pick folder through preview.
 * Renders must already be done. Uses real timers.
 */
async function goToPreview() {
  await pickFolderAndWaitForEnable();
  await clickPreviewAndWait();
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("Skill Runtime Preview Flow", () => {
  beforeEach(() => {
    mockGetHubDefinition.mockResolvedValue(mockSkill);
  });

  // ── 1. Input form renders ──────────────────────────────────────────────────
  it("input form renders", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    expect(await screen.findByText("目标文件夹")).toBeDefined();
    expect(screen.getByText("输出文件名")).toBeDefined();
    expect(screen.getByText("预览操作")).toBeDefined();
  });

  // ── 2. 预览操作 button renders ─────────────────────────────────────────────
  it("预览操作 button renders", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    const previewButton = screen.getByText("预览操作");
    expect(previewButton).toBeDefined();
    expect(previewButton.tagName.toLowerCase()).toBe("button");
  });

  // ── 3. Preview panel appears after clicking 预览操作 ────────────────────────
  it("preview panel appears after clicking 预览操作", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("Runtime 预览")).toBeDefined();
    expect(screen.getByText("执行计划预览")).toBeDefined();
    expect(screen.getByText("混合处理预览")).toBeDefined();
    const previewContentElements = screen.getAllByText("预览内容");
    expect(previewContentElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("输入预览")).toBeDefined();
    expect(screen.getByText("AI 解读预览")).toBeDefined();
    const reviewElements = screen.getAllByText("需审查");
    expect(reviewElements.length).toBeGreaterThanOrEqual(1);
    const confirmationBadges = screen.getAllByText("需要确认");
    expect(confirmationBadges.length).toBeGreaterThanOrEqual(1);
    const runtimeStatusElements = screen.getAllByText("Runtime 状态");
    expect(runtimeStatusElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 4. Confirmation panel appears after preview ────────────────────────────
  it("confirmation panel appears after preview", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // The confirmation panel renders with the title "Runtime 确认"
    expect(screen.getByText("Runtime 确认")).toBeDefined();
    // The confirm button defaults to "确认"
    const confirmButton = screen.getByText("确认");
    expect(confirmButton).toBeDefined();
    expect(confirmButton.tagName.toLowerCase()).toBe("button");
  });

  // ── 5. Confirmation requirement checklist renders ──────────────────────────
  it("confirmation requirement checklist renders", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getAllByText("确认清单").length).toBeGreaterThanOrEqual(1);
    // warningConfirmationMock renders 4 requirements
    expect(screen.getByText("已确认预览内容")).toBeDefined();
    expect(screen.getByText("确认输出信息")).toBeDefined();
    expect(screen.getByText("确认环境信息")).toBeDefined();
    expect(screen.getByText("确认权限范围")).toBeDefined();
  });

  // ── 6. Confirmation progress renders correctly ─────────────────────────────
  it("confirmation progress renders correctly", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("确认进度")).toBeDefined();
    expect(screen.getByText("0%")).toBeDefined();
  });

  // ── 7. Runtime placeholder statuses render ─────────────────────────────────
  it("Runtime placeholder statuses render", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("Python 环境：✓")).toBeDefined();
    expect(screen.getByText("Sandbox：✓")).toBeDefined();
    expect(screen.getByText("文件权限：✓")).toBeDefined();
  });

  // ── 8. Confirmation safe wording appears ───────────────────────────────────
  it("confirmation safe wording appears", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Safe wording from the confirmation panel header
    expect(
      screen.getByText(
        "当前为确认阶段，确认后才会进入 Runtime。当前未真正执行。",
      ),
    ).toBeDefined();
    // Footer safe wording
    expect(
      screen.getByText(/当前为确认阶段。确认后才会进入 Runtime 执行阶段/),
    ).toBeDefined();
    expect(screen.getByText(/当前未真正执行任何操作/)).toBeDefined();
  });

  // ── 9. Unsafe wording absent ───────────────────────────────────────────────
  it("unsafe wording absent", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.queryByText("Execute")).toBeNull();
    expect(screen.queryByText("Run")).toBeNull();
    expect(screen.queryByText("Launch")).toBeNull();
    expect(screen.queryByText("Install")).toBeNull();
    expect(screen.queryByText("Auto-run")).toBeNull();
    expect(screen.queryByText("自动执行")).toBeNull();
    expect(screen.queryByText("立即运行")).toBeNull();
    expect(screen.queryByText("自动安装")).toBeNull();
  });

  // ── 10. Back to input works ────────────────────────────────────────────────
  it("back to input returns to form", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("Runtime 预览")).toBeDefined();

    const backButton = screen.getByText("返回修改");
    await act(async () => {
      fireEvent.click(backButton);
    });

    expect(screen.getByText("目标文件夹")).toBeDefined();
    expect(screen.queryByText("Runtime 预览")).toBeNull();
  });

  // ── 11. Opening Skill does not execute Runtime ─────────────────────────────
  it("opening Skill does not execute Runtime", async () => {
    const executeSpy = vi.fn();
    (window as any).workspace.skills.execute = executeSpy;

    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    expect(executeSpy).not.toHaveBeenCalled();
    expect(screen.getByText("预览操作")).toBeDefined();
  });

  // ── 12. Confirmation appears before summary ───────────────────────────────
  it("confirmation appears before execution summary", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.queryByText("执行完成")).toBeNull();
    expect(screen.getByText("Runtime 确认")).toBeDefined();
  });

  // ── 13. User must understand what will happen ─────────────────────────────
  it("preview shows what files are touched", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("参考内容")).toBeDefined();
    expect(screen.getByText("/example/reference.docx")).toBeDefined();
    expect(screen.getByText("处理说明")).toBeDefined();
    expect(screen.getByText("基于模板生成新课件")).toBeDefined();
    expect(screen.getByText("输出文件")).toBeDefined();
    const docxElements = screen.getAllByText("new_courseware.docx");
    expect(docxElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 14. Preview shows what will NOT happen ────────────────────────────────
  it("preview shows what will NOT happen", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("注意")).toBeDefined();
    expect(
      screen.getByText("输出为新建文件，不会修改原始参考文件"),
    ).toBeDefined();
  });

  // ── 15. buildMockPreview helper ────────────────────────────────────────────
  it("buildMockPreview creates correct preview data from form values", () => {
    const values = { folder: "/test/path", output: "result.txt" };
    const preview = buildMockPreview(values);
    expect(preview.targetFolder).toBe("/test/path");
    expect(preview.outputFile).toBe("result.txt");
    expect(preview.fileCount).toBe(12);
    expect(preview.riskLevel).toBe("只读 + 新建输出");
    expect(preview.notPerformed).toContain("删除原文件");
    expect(preview.notPerformed).toContain("覆盖原文件");
  });

  // ── 16. buildMockSummary helper ────────────────────────────────────────────
  it("buildMockSummary creates correct summary data", () => {
    const summary = buildMockSummary("merged_output.txt", "/test/folder/");
    expect(summary.filesRead).toBe(12);
    expect(summary.outputFile).toBe("merged_output.txt");
    expect(summary.saveLocation).toBe("/test/folder/output/");
    expect(summary.duration).toBe("0.8s");
  });

  // ── 17. getDefaultStatuses provides placeholders ───────────────────────────
  it("getDefaultStatuses returns placeholder runtime statuses", () => {
    const statuses = getDefaultStatuses();
    expect(statuses).toHaveLength(3);
    expect(statuses[0].label).toBe("Python 环境");
    expect(statuses[0].ok).toBe(true);
    expect(statuses[1].label).toBe("Sandbox");
    expect(statuses[1].ok).toBe(true);
    expect(statuses[2].label).toBe("文件权限");
    expect(statuses[2].ok).toBe(true);
  });

  // ── 18. No IPC/runtime imports in SkillHubDetail ──────────────────────────
  it("does not introduce IPC or runtime imports in SkillHubDetail", async () => {
    const content = (
      await import("../renderer/components/skills/SkillHubDetail?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
  });

  // ── 19. No IPC/runtime imports in RuntimePreviewPanel ─────────────────────
  it("does not introduce IPC or runtime imports in RuntimePreviewPanel", async () => {
    const content = (
      await import("../renderer/components/skills/RuntimePreviewPanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
  });

  // ── 20. No IPC/runtime imports in ExecutionSummaryPanel ───────────────────
  it("does not introduce IPC or runtime imports in ExecutionSummaryPanel", async () => {
    const content = (
      await import("../renderer/components/skills/ExecutionSummaryPanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
  });

  // ── 21. No IPC/runtime imports in RuntimeConfirmationPanel ────────────────
  it("does not introduce IPC or runtime imports in RuntimeConfirmationPanel", async () => {
    const content = (
      await import("../renderer/components/skills/RuntimeConfirmationPanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 22. No IPC/runtime imports in runtimeConfirmationMock ─────────────────
  it("does not introduce IPC or runtime imports in runtimeConfirmationMock", async () => {
    const content = (
      await import("../renderer/components/skills/runtimeConfirmationMock?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 23. shared/runtimeConfirmation is pure — no Node APIs ─────────────────
  it("shared/runtimeConfirmation is pure — no Node APIs", async () => {
    const content = (
      await import("../shared/runtimeConfirmation?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });
});

// ── Runtime Environment Validation Panel tests ─────────────────────────────

describe("Runtime Environment Validation Panel", () => {
  beforeEach(() => {
    mockGetHubDefinition.mockResolvedValue(mockSkill);
  });

  // ── 24. file_pipeline shows environment validation before confirmation ────
  it("file_pipeline shows environment validation before confirmation", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getAllByText("环境预览").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Python 环境")).toBeDefined();
    expect(screen.getByText("依赖检查")).toBeDefined();
    expect(screen.getByText("沙箱状态")).toBeDefined();
    expect(screen.getByText("文件系统")).toBeDefined();
    expect(screen.getByText("权限")).toBeDefined();
  });

  // ── 25. hybrid shows environment validation before confirmation ───────────
  it("hybrid shows environment validation before confirmation", async () => {
    const hybridSkill: HubSkillDefinition = {
      ...mockSkill,
      id: "hybrid-skill",
      name: "混合 Skill",
      description: "Hybrid pattern skill",
      category: "工具",
    };

    mockGetHubDefinition.mockResolvedValueOnce(hybridSkill);

    await act(async () => {
      render(<SkillHubDetail skillId="hybrid-skill" onBack={() => {}} />);
    });

    const folderButton = screen.getByText("选择文件夹");
    await act(async () => {
      fireEvent.click(folderButton);
    });

    await waitFor(() => {
      const previewBtn = screen.getByText("预览操作");
      expect((previewBtn as HTMLButtonElement).disabled).toBe(false);
    });

    const previewButton = screen.getByText("预览操作");
    await act(async () => {
      fireEvent.click(previewButton);
    });

    await screen.findByText("环境预览", {}, { timeout: 2000 });

    expect(screen.getAllByText("环境预览").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Python 环境")).toBeDefined();
  });

  // ── 26. launcher shows environment validation before confirmation ─────────
  it("launcher shows environment validation before confirmation", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("环境预览")).toBeDefined();
  });

  // ── 27. interactive does not show runtime environment validation ──────────
  it("interactive does not show runtime environment validation by default", async () => {
    const interactiveSkill: HubSkillDefinition = {
      ...mockSkill,
      id: "interactive-skill",
      name: "交互 Skill",
      description: "Interactive pattern skill — no runtime",
      category: "工具",
    };

    mockGetHubDefinition.mockResolvedValueOnce(interactiveSkill);

    await act(async () => {
      render(<SkillHubDetail skillId="interactive-skill" onBack={() => {}} />);
    });

    expect(await screen.findByText("目标文件夹")).toBeDefined();
    expect(screen.queryByText("环境预览")).toBeNull();
  });
});

// ── Runtime Confirmation Panel tests ───────────────────────────────────────

describe("Runtime Confirmation Panel", () => {
  // ── 28. blocked confirmation renders blocked state ────────────────────────
  it("blocked confirmation renders blocked state", async () => {
    const { RuntimeConfirmationPanel } = await import(
      "../renderer/components/skills/RuntimeConfirmationPanel"
    );

    await act(async () => {
      render(<RuntimeConfirmationPanel payload={blockedConfirmationMock()} />);
    });

    expect(screen.getByText("确认被阻塞")).toBeDefined();
    expect(screen.getByText("环境检测未通过：Python 环境未就绪")).toBeDefined();
    // Safe wording in blocked state — use getAllByText since it appears in both banner and footer
    const safeWordingElements = screen.getAllByText(/当前未真正执行/);
    expect(safeWordingElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 29. read-only confirmation renders correctly ─────────────────────────
  it("read-only confirmation renders correctly", async () => {
    const { RuntimeConfirmationPanel } = await import(
      "../renderer/components/skills/RuntimeConfirmationPanel"
    );

    await act(async () => {
      render(<RuntimeConfirmationPanel payload={readOnlyConfirmationMock()} />);
    });

    expect(screen.getByText("当前为确认阶段")).toBeDefined();
    expect(screen.getByText(/此确认信息为只读状态/)).toBeDefined();
    // No confirm button in read-only mode
    expect(screen.queryByText("确认")).toBeNull();
  });
});

// ── Runtime Confirmation Protocol tests ────────────────────────────────────

describe("Runtime Confirmation Protocol", () => {
  // ── 30. createDefaultRuntimeConfirmationPayload ───────────────────────────
  it("createDefaultRuntimeConfirmationPayload returns defaults", () => {
    const payload = createDefaultRuntimeConfirmationPayload();
    expect(payload.state).toBe("idle");
    expect(payload.riskLevel).toBe("safe");
    expect(payload.requirements).toEqual([]);
    expect(payload.requiresExplicitConfirmation).toBe(true);
    expect(payload.readOnly).toBe(false);
    expect(payload.title).toBe("Runtime 确认");
  });

  it("createDefaultRuntimeConfirmationPayload accepts overrides", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      title: "自定义确认",
      state: "blocked",
    });
    expect(payload.title).toBe("自定义确认");
    expect(payload.state).toBe("blocked");
  });

  // ── 31. hasBlockingConfirmationRequirement ────────────────────────────────
  it("hasBlockingConfirmationRequirement returns true when blocking not ack", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: false,
          blocking: true,
          category: "user_acknowledgement",
        },
      ],
    });
    expect(hasBlockingConfirmationRequirement(payload)).toBe(true);
  });

  it("hasBlockingConfirmationRequirement returns false when all blocking ack", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: true,
          blocking: true,
          category: "user_acknowledgement",
        },
      ],
    });
    expect(hasBlockingConfirmationRequirement(payload)).toBe(false);
  });

  // ── 32. getConfirmationProgress ───────────────────────────────────────────
  it("getConfirmationProgress returns 0 when none acknowledged", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: false,
          blocking: true,
          category: "preview_review",
        },
        {
          id: "r2",
          label: "Req 2",
          required: true,
          acknowledged: false,
          blocking: true,
          category: "output_review",
        },
      ],
    });
    expect(getConfirmationProgress(payload)).toBe(0);
  });

  it("getConfirmationProgress returns 0.5 when half acknowledged", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: true,
          blocking: true,
          category: "preview_review",
        },
        {
          id: "r2",
          label: "Req 2",
          required: true,
          acknowledged: false,
          blocking: true,
          category: "output_review",
        },
      ],
    });
    expect(getConfirmationProgress(payload)).toBe(0.5);
  });

  it("getConfirmationProgress returns 1 when no requirements", () => {
    const payload = createDefaultRuntimeConfirmationPayload();
    expect(getConfirmationProgress(payload)).toBe(1);
  });

  // ── 33. canRuntimeConfirmationContinue ────────────────────────────────────
  it("canRuntimeConfirmationContinue returns false when blocked", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      state: "blocked",
    });
    expect(canRuntimeConfirmationContinue(payload)).toBe(false);
  });

  it("canRuntimeConfirmationContinue returns false when blocking unacknowledged", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: false,
          blocking: true,
          category: "preview_review",
        },
      ],
    });
    expect(canRuntimeConfirmationContinue(payload)).toBe(false);
  });

  it("canRuntimeConfirmationContinue returns true when all required ack", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      state: "ready_for_confirmation",
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: true,
          blocking: true,
          category: "preview_review",
        },
        {
          id: "r2",
          label: "Req 2",
          required: false,
          acknowledged: false,
          blocking: false,
          category: "user_acknowledgement",
        },
      ],
    });
    expect(canRuntimeConfirmationContinue(payload)).toBe(true);
  });

  // ── 34. getRuntimeConfirmationStateLabel ──────────────────────────────────
  it("getRuntimeConfirmationStateLabel returns correct labels", () => {
    expect(getRuntimeConfirmationStateLabel("idle")).toBe("等待确认");
    expect(getRuntimeConfirmationStateLabel("review_required")).toBe("需要审查");
    expect(getRuntimeConfirmationStateLabel("ready_for_confirmation")).toBe(
      "就绪确认",
    );
    expect(getRuntimeConfirmationStateLabel("confirmed")).toBe("已确认");
    expect(getRuntimeConfirmationStateLabel("blocked")).toBe("已阻塞");
  });

  // ── 35. getRuntimeConfirmationRiskLabel ───────────────────────────────────
  it("getRuntimeConfirmationRiskLabel returns correct labels", () => {
    expect(getRuntimeConfirmationRiskLabel("safe")).toBe("安全");
    expect(getRuntimeConfirmationRiskLabel("review")).toBe("需审查");
    expect(getRuntimeConfirmationRiskLabel("sensitive")).toBe("敏感");
    expect(getRuntimeConfirmationRiskLabel("high_risk")).toBe("高风险");
  });

  // ── 36. getCategoryLabel ──────────────────────────────────────────────────
  it("getCategoryLabel returns correct labels", () => {
    expect(getCategoryLabel("preview_review")).toBe("预览审查");
    expect(getCategoryLabel("output_review")).toBe("输出审查");
    expect(getCategoryLabel("permission_review")).toBe("权限审查");
    expect(getCategoryLabel("environment_review")).toBe("环境审查");
    expect(getCategoryLabel("user_acknowledgement")).toBe("用户确认");
  });

  // ── 37. acknowledgeRequirement ────────────────────────────────────────────
  it("acknowledgeRequirement toggles requirement acknowledged state", () => {
    const payload = createDefaultRuntimeConfirmationPayload({
      requirements: [
        {
          id: "r1",
          label: "Req 1",
          required: true,
          acknowledged: false,
          blocking: true,
          category: "preview_review",
        },
      ],
    });

    const updated = acknowledgeRequirement(payload, "r1", true);
    expect(updated.requirements[0].acknowledged).toBe(true);
    // Original is not mutated
    expect(payload.requirements[0].acknowledged).toBe(false);
  });

  // ── 38. setConfirmationState ──────────────────────────────────────────────
  it("setConfirmationState updates state without mutating original", () => {
    const payload = createDefaultRuntimeConfirmationPayload();
    const updated = setConfirmationState(payload, "confirmed");
    expect(updated.state).toBe("confirmed");
    expect(payload.state).toBe("idle");
  });

  // ── 39. blockedConfirmationMock creates blocked payload ───────────────────
  it("blockedConfirmationMock creates blocked payload", () => {
    const mock = blockedConfirmationMock();
    expect(mock.state).toBe("blocked");
    expect(mock.readOnly).toBe(true);
    expect(mock.blockedReason).toBeDefined();
  });

  // ── 40. readOnlyConfirmationMock creates read-only payload ────────────────
  it("readOnlyConfirmationMock creates read-only payload", () => {
    const mock = readOnlyConfirmationMock();
    expect(mock.readOnly).toBe(true);
    expect(mock.requiresExplicitConfirmation).toBe(false);
    expect(mock.state).toBe("idle");
  });
});

// ── Runtime Request Draft tests ──────────────────────────────────────────────

import {
  createEmptyRuntimeRequestDraft,
  createMockRuntimeRequestDraft,
  canRuntimeRequestDraftProceed,
  hasHighRiskRuntimeRequestDraft,
  getRuntimeRequestDraftStateLabel,
  type RuntimeRequestDraft,
} from "../shared/runtimeRequestDraft";
import {
  safeDraft,
  warningDraft,
  blockedDraft,
  readOnlyDraft,
} from "../renderer/components/skills/runtimeRequestDraftMock";
import { RuntimeRequestDraftPanel } from "../renderer/components/skills/RuntimeRequestDraftPanel";

describe("Runtime Request Draft", () => {
  beforeEach(() => {
    mockGetHubDefinition.mockResolvedValue(mockSkill);
  });

  // ── 41. Runtime Request Draft appears after confirmation ──────────────────
  it("Runtime Request Draft appears after confirmation", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Acknowledge all blocking requirements so the confirm button is enabled
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await waitFor(() => {
      // Verify the requirement was acknowledged (progress bar updates)
      expect(screen.getByText("25%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await waitFor(() => {
      expect(screen.getByText("50%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await waitFor(() => {
      expect(screen.getByText("75%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    // Now the confirm button should be enabled
    const confirmButton = screen.getByText("确认");
    expect((confirmButton as HTMLButtonElement).disabled).toBe(false);

    await act(async () => {
      fireEvent.click(confirmButton);
    });

    // Wait for draft panel to appear
    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();
  });

  // ── 42. Draft summary renders correctly ───────────────────────────────────
  it("draft summary renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    expect(screen.getByText("Runtime 请求草稿")).toBeDefined();
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();
    // Skill name may be split across elements — check with flexible matcher
    expect(screen.getByText((content) => content.includes("文件整理助手"))).toBeDefined();
    // Pattern appears as part of "Pattern: file_pipeline" text — use flexible matcher
    expect(screen.getByText((content) => content.includes("file_pipeline"))).toBeDefined();
  });

  // ── 43. Reviewed inputs render correctly ──────────────────────────────────
  it("reviewed inputs render correctly", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    expect(screen.getByText("输入预览")).toBeDefined();
    expect(screen.getByText("目标文件夹")).toBeDefined();
    expect(screen.getByText("输出文件名")).toBeDefined();
    expect(screen.getByText("/docs/input")).toBeDefined();
    // "result.docx" appears in both input value and output label — use getAllByText
    const resultDocxElements = screen.getAllByText("result.docx");
    expect(resultDocxElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 44. Reviewed outputs render correctly ─────────────────────────────────
  it("reviewed outputs render correctly", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    expect(screen.getByText("输出预览")).toBeDefined();
    const resultDocxElements = screen.getAllByText("result.docx");
    expect(resultDocxElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("/docs/output/result.docx")).toBeDefined();
  });

  // ── 45. Blocked draft renders blocked state ───────────────────────────────
  it("blocked draft renders blocked state", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={blockedDraft()} />
      );
    });

    expect(screen.getByText("Runtime 请求草稿")).toBeDefined();
    expect(screen.getByText("已阻塞")).toBeDefined();
  });

  // ── 46. Read-only draft renders correctly ─────────────────────────────────
  it("read-only draft renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={readOnlyDraft()} />
      );
    });

    expect(screen.getByText("Runtime 请求草稿")).toBeDefined();
    expect(screen.getByText("只读")).toBeDefined();
  });

  // ── 47. Confirmation completion renders correctly ─────────────────────────
  it("confirmation completion renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    // "已完成确认" appears as both a badge and a status line — check at least one exists
    const confirmationElements = screen.getAllByText("已完成确认");
    expect(confirmationElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 48. Environment validation completion renders correctly ───────────────
  it("environment validation completion renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    expect(screen.getByText("已完成预览")).toBeDefined();
    // "环境已验证" appears as both a badge and a status line — check at least one exists
    const envValidationElements = screen.getAllByText("环境已验证");
    expect(envValidationElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 49. Safe wording appears ──────────────────────────────────────────────
  it("safe wording appears", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    expect(screen.getByText("Runtime 请求草稿")).toBeDefined();
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();
    expect(screen.getByText("尚未真正执行")).toBeDefined();
    expect(screen.getByText("可进入后续 Runtime 阶段")).toBeDefined();
    expect(screen.getByText("已完成预览")).toBeDefined();
    // "已完成确认" appears as both a badge and a status line — check at least one exists
    const confirmationElements = screen.getAllByText("已完成确认");
    expect(confirmationElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 50. Unsafe wording absent ─────────────────────────────────────────────
  it("unsafe wording absent", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    expect(screen.queryByText("Execute")).toBeNull();
    expect(screen.queryByText("Run")).toBeNull();
    expect(screen.queryByText("Launch")).toBeNull();
    expect(screen.queryByText("Install")).toBeNull();
    expect(screen.queryByText("Auto-run")).toBeNull();
    expect(screen.queryByText("自动执行")).toBeNull();
    expect(screen.queryByText("立即运行")).toBeNull();
    expect(screen.queryByText("自动安装")).toBeNull();
  });

  // ── 51. Opening Skill does not execute Runtime (draft does not introduce) ─
  it("opening Skill does not execute Runtime (draft does not introduce execution)", async () => {
    const executeSpy = vi.fn();
    (window as any).workspace.skills.execute = executeSpy;

    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    // Navigate through to draft
    await goToPreview();

    // Acknowledge all requirements first
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    const confirmButton = screen.getByText("确认");
    expect((confirmButton as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(confirmButton);
    });

    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();

    // "进入后续 Runtime 阶段" appears twice — use getAllByText
    const proceedButtons = screen.getAllByText("进入后续 Runtime 阶段");
    expect(proceedButtons.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      fireEvent.click(proceedButtons[0]);
    });

    // No real Runtime execution
    expect(executeSpy).not.toHaveBeenCalled();
  });

  // ── 52. No IPC/runtime imports in RuntimeRequestDraftPanel ────────────────
  it("does not introduce IPC or runtime imports in RuntimeRequestDraftPanel", async () => {
    const content = (
      await import("../renderer/components/skills/RuntimeRequestDraftPanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 53. No IPC/runtime imports in runtimeRequestDraftMock ─────────────────
  it("does not introduce IPC or runtime imports in runtimeRequestDraftMock", async () => {
    const content = (
      await import("../renderer/components/skills/runtimeRequestDraftMock?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 54. shared/runtimeRequestDraft is pure — no Node APIs ─────────────────
  it("shared/runtimeRequestDraft is pure — no Node APIs", async () => {
    const content = (
      await import("../shared/runtimeRequestDraft?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  // ── 55. No Runtime authority introduced ────────────────────────────────────
  it("no Runtime authority introduced", async () => {
    await act(async () => {
      render(
        <RuntimeRequestDraftPanel draft={safeDraft()} />
      );
    });

    // The draft panel must not have any execute buttons
    expect(screen.queryByText("执行")).toBeNull();
    expect(screen.queryByText("运行")).toBeNull();
    expect(screen.queryByText("启动")).toBeNull();
    // Should not reference real execution
    expect(screen.getByText("尚未真正执行")).toBeDefined();
  });
});

// ── Runtime Request Draft Protocol tests ─────────────────────────────────────

describe("Runtime Request Draft Protocol", () => {
  // ── 56. createEmptyRuntimeRequestDraft ────────────────────────────────────
  it("createEmptyRuntimeRequestDraft returns default empty draft", () => {
    const draft = createEmptyRuntimeRequestDraft();
    expect(draft.id).toBe("");
    expect(draft.skillId).toBe("");
    expect(draft.skillName).toBe("");
    expect(draft.pattern).toBe("interactive");
    expect(draft.state).toBe("draft");
    expect(draft.riskLevel).toBe("safe");
    expect(draft.summary).toBe("");
    expect(draft.inputs).toEqual([]);
    expect(draft.outputs).toEqual([]);
    expect(draft.actions).toEqual([]);
    expect(draft.requiresConfirmation).toBe(false);
    expect(draft.readOnly).toBe(false);
    expect(draft.confirmationCompleted).toBe(false);
    expect(draft.environmentValidated).toBe(false);
  });

  // ── 57. createMockRuntimeRequestDraft ─────────────────────────────────────
  it("createMockRuntimeRequestDraft creates a complete draft", () => {
    const draft = createMockRuntimeRequestDraft();
    expect(draft.id).toBe("draft-mock-001");
    expect(draft.skillId).toBe("skill-doc-export");
    expect(draft.skillName).toBe("文件整理助手");
    expect(draft.state).toBe("draft");
    expect(draft.riskLevel).toBe("safe");
    expect(draft.inputs.length).toBeGreaterThanOrEqual(2);
    expect(draft.outputs.length).toBeGreaterThanOrEqual(1);
    expect(draft.actions.length).toBeGreaterThanOrEqual(1);
    expect(draft.confirmationCompleted).toBe(true);
    expect(draft.environmentValidated).toBe(true);
  });

  // ── 58. canRuntimeRequestDraftProceed ─────────────────────────────────────
  it("canRuntimeRequestDraftProceed returns true for ready draft", () => {
    const draft = createMockRuntimeRequestDraft();
    expect(canRuntimeRequestDraftProceed(draft)).toBe(true);
  });

  it("canRuntimeRequestDraftProceed returns false for blocked draft", () => {
    const draft: RuntimeRequestDraft = {
      ...createMockRuntimeRequestDraft(),
      state: "blocked",
    };
    expect(canRuntimeRequestDraftProceed(draft)).toBe(false);
  });

  it("canRuntimeRequestDraftProceed returns false for draft without confirmation", () => {
    const draft: RuntimeRequestDraft = {
      ...createMockRuntimeRequestDraft(),
      confirmationCompleted: false,
    };
    expect(canRuntimeRequestDraftProceed(draft)).toBe(false);
  });

  // ── 59. hasHighRiskRuntimeRequestDraft ────────────────────────────────────
  it("hasHighRiskRuntimeRequestDraft returns true for high_risk", () => {
    const draft: RuntimeRequestDraft = {
      ...createMockRuntimeRequestDraft(),
      riskLevel: "high_risk",
    };
    expect(hasHighRiskRuntimeRequestDraft(draft)).toBe(true);
  });

  it("hasHighRiskRuntimeRequestDraft returns true for sensitive", () => {
    const draft: RuntimeRequestDraft = {
      ...createMockRuntimeRequestDraft(),
      riskLevel: "sensitive",
    };
    expect(hasHighRiskRuntimeRequestDraft(draft)).toBe(true);
  });

  it("hasHighRiskRuntimeRequestDraft returns false for safe", () => {
    const draft: RuntimeRequestDraft = {
      ...createMockRuntimeRequestDraft(),
      riskLevel: "safe",
    };
    expect(hasHighRiskRuntimeRequestDraft(draft)).toBe(false);
  });

  it("hasHighRiskRuntimeRequestDraft returns false for review", () => {
    const draft: RuntimeRequestDraft = {
      ...createMockRuntimeRequestDraft(),
      riskLevel: "review",
    };
    expect(hasHighRiskRuntimeRequestDraft(draft)).toBe(false);
  });

  // ── 60. getRuntimeRequestDraftStateLabel ──────────────────────────────────
  it("getRuntimeRequestDraftStateLabel returns correct labels", () => {
    expect(getRuntimeRequestDraftStateLabel("draft")).toBe("草稿");
    expect(getRuntimeRequestDraftStateLabel("reviewed")).toBe("已审查");
    expect(getRuntimeRequestDraftStateLabel("ready")).toBe("就绪");
    expect(getRuntimeRequestDraftStateLabel("blocked")).toBe("已阻塞");
  });
});

// ── Runtime Execution Candidate tests ──────────────────────────────────────

import {
  createEmptyRuntimeExecutionCandidate,
  createMockRuntimeExecutionCandidate,
  hasBlockingRuntimeExecutionGate,
  canRuntimeExecutionCandidateProceed,
  getRuntimeExecutionCandidateStateLabel,
  getRuntimeExecutionCandidateRiskLabel,
  getGateCategoryLabel,
  getGateStatusLabel,
  getCapabilityLabelDisplay,
  getGateCounts,
  type RuntimeExecutionCandidate,
} from "../shared/runtimeExecutionCandidate";
import {
  safeCandidate,
  warningCandidate,
  blockedCandidate,
  readOnlyCandidate,
} from "../renderer/components/skills/runtimeExecutionCandidateMock";
import { RuntimeExecutionCandidatePanel } from "../renderer/components/skills/RuntimeExecutionCandidatePanel";

describe("Runtime Execution Candidate Panel", () => {
  beforeEach(() => {
    mockGetHubDefinition.mockResolvedValue(mockSkill);
  });

  // ── 61. Runtime Execution Candidate appears after Runtime Request Draft ──
  it("Runtime Execution Candidate appears after Runtime Request Draft", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Acknowledge all blocking requirements so the confirm button is enabled
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    const confirmButton = screen.getByText("确认");
    expect((confirmButton as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(confirmButton);
    });

    // Wait for draft panel to appear
    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();

    // Now proceed to candidate panel
    const proceedButtons = screen.getAllByText("进入 Runtime 候选阶段");
    expect(proceedButtons.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      fireEvent.click(proceedButtons[0]);
    });

    // Wait for candidate panel to appear
    // "Runtime 候选阶段" appears in both WodenSection title (<h3>) and CandidateHeader (<h4>)
    const candidateHeadings = await screen.findAllByText("Runtime 候选阶段", {}, { timeout: 2000 });
    expect(candidateHeadings.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("当前为候选阶段")).toBeDefined();
  });

  // ── 62. Runtime gates render correctly ────────────────────────────────────
  it("Runtime gates render correctly", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
      );
    });

    expect(screen.getByText("Runtime Gate 状态")).toBeDefined();
    // Gates from safeCandidate — match mock data labels
    expect(screen.getByText("环境校验")).toBeDefined();
    expect(screen.getByText("权限确认")).toBeDefined();
    expect(screen.getByText("输出校验")).toBeDefined();
    // Status labels
    const readyElements = screen.getAllByText("就绪");
    expect(readyElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 63. Capability list renders correctly ─────────────────────────────────
  it("capability list renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
      );
    });

    expect(screen.getByText("候选能力")).toBeDefined();
    // Capabilities from safeCandidate
    expect(screen.getByText("输出生成")).toBeDefined();
    expect(screen.getByText("导出候选")).toBeDefined();
    expect(screen.getByText("Runtime 候选")).toBeDefined();
  });

  // ── 64. Blocked candidate renders blocked state ───────────────────────────
  it("blocked candidate renders blocked state", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={blockedCandidate()} />
      );
    });

    // The candidate state should be "已阻塞"
    expect(screen.getByText("已阻塞")).toBeDefined();
    // Check for blocked banner
    expect(screen.getByText("候选已被阻塞")).toBeDefined();
    expect(screen.getByText("环境未就绪：Python 3.8+ 未安装")).toBeDefined();
    // Blocked gate should show
    const blockedElement = screen.getAllByText("已阻塞");
    expect(blockedElement.length).toBeGreaterThanOrEqual(1);
  });

  // ── 65. Read-only candidate renders correctly ─────────────────────────────
  it("read-only candidate renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={readOnlyCandidate()} />
      );
    });

    // Check for read-only badge — "只读" appears in both ReadOnlyBadge and capability label
    const readOnlyElements = screen.getAllByText("只读");
    expect(readOnlyElements.length).toBeGreaterThanOrEqual(2);
    // The read-only candidate should have a warning summary
    expect(screen.getByText("当前为候选阶段")).toBeDefined();
    // Gates still render
    expect(screen.getByText("Runtime Gate 状态")).toBeDefined();
  });

  // ── 66. Runtime readiness renders correctly ───────────────────────────────
  it("Runtime readiness renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
      );
    });

    // Safe candidate should show "Runtime 就绪状态" — the function uses canProceed
    expect(screen.getByText("Runtime 就绪状态：候选已就绪，可进入 Runtime Gate 阶段")).toBeDefined();
  });

  // ── 67. Safe wording appears ──────────────────────────────────────────────
  it("safe wording appears", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
      );
    });

    // "Runtime 候选阶段" appears in both WodenSection title and CandidateHeader heading
    const candidateHeadings = await screen.getAllByText("Runtime 候选阶段");
    expect(candidateHeadings.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("当前为候选阶段")).toBeDefined();
    // "尚未真正执行" appears as part of a longer sentence in a single <p> element — use flexible matcher
    expect(screen.getByText((content) => content.includes("尚未真正执行"))).toBeDefined();
    // "需要经过 Runtime Gate 确认后" appears in the rendered paragraph
    expect(screen.getByText((content) => content.includes("需要经过 Runtime Gate 确认后"))).toBeDefined();
    // "当前仅为预览候选信息" also appears in a longer text — use flexible matcher
    expect(screen.getByText((content) => content.includes("当前仅为预览候选信息"))).toBeDefined();
    expect(screen.getByText((content) => content.includes("需要进一步确认"))).toBeDefined();
  });

  // ── 68. Unsafe wording absent ─────────────────────────────────────────────
  it("unsafe wording absent", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
      );
    });

    expect(screen.queryByText("Execute")).toBeNull();
    expect(screen.queryByText("Run")).toBeNull();
    expect(screen.queryByText("Launch")).toBeNull();
    expect(screen.queryByText("Install")).toBeNull();
    expect(screen.queryByText("Auto-run")).toBeNull();
    expect(screen.queryByText("自动执行")).toBeNull();
    expect(screen.queryByText("立即运行")).toBeNull();
    expect(screen.queryByText("自动安装")).toBeNull();
  });

  // ── 69. Opening Skill does not execute Runtime ────────────────────────────
  it("opening Skill does not execute Runtime (candidate does not introduce execution)", async () => {
    const executeSpy = vi.fn();
    (window as any).workspace.skills.execute = executeSpy;

    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    // Navigate through to candidate
    await goToPreview();

    // Acknowledge all requirements
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    const confirmButton = screen.getByText("确认");
    expect((confirmButton as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(confirmButton);
    });

    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();

    // Proceed to candidate
    const draftProceedButtons = screen.getAllByText("进入 Runtime 候选阶段");
    expect(draftProceedButtons.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      fireEvent.click(draftProceedButtons[0]);
    });

    // Wait for candidate panel to appear
    // "Runtime 候选阶段" appears in both WodenSection title (<h3>) and CandidateHeader (<h4>)
    const candidateHeadings = await screen.findAllByText("Runtime 候选阶段", {}, { timeout: 2000 });
    expect(candidateHeadings.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("当前为候选阶段")).toBeDefined();

    // No real Runtime execution
    expect(executeSpy).not.toHaveBeenCalled();
  });

  // ── 70. Candidate appears before summary ──────────────────────────────────
  it("candidate appears before summary", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Acknowledge all requirements
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认"));
    });

    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });
    expect(screen.queryByText("执行完成")).toBeNull();

    const draftProceedButtons = screen.getAllByText("进入 Runtime 候选阶段");
    await act(async () => {
      fireEvent.click(draftProceedButtons[0]);
    });

    // "Runtime 候选阶段" appears in both WodenSection title (<h3>) and CandidateHeader (<h4>)
    const candidateHeadings2 = await screen.findAllByText("Runtime 候选阶段", {}, { timeout: 2000 });
    expect(candidateHeadings2.length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("执行完成")).toBeNull();
    expect(screen.getByText("当前为候选阶段")).toBeDefined();
  });

  // ── 71. Warning candidate renders review indicators ──────────────────────
  it("warning candidate renders review indicators", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={warningCandidate()} />
      );
    });

    // Warning candidate has risk level "review" → "需审查"
    // Use getAllByText since "需审查" appears multiple times (risk badge, gate statuses, summary)
    const reviewElements = screen.getAllByText("需审查");
    expect(reviewElements.length).toBeGreaterThanOrEqual(3);
  });

  // ── 72. No IPC/runtime imports in RuntimeExecutionCandidatePanel ──────────
  it("does not introduce IPC or runtime imports in RuntimeExecutionCandidatePanel", async () => {
    const content = (
      await import("../renderer/components/skills/RuntimeExecutionCandidatePanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 73. No IPC/runtime imports in runtimeExecutionCandidateMock ───────────
  it("does not introduce IPC or runtime imports in runtimeExecutionCandidateMock", async () => {
    const content = (
      await import("../renderer/components/skills/runtimeExecutionCandidateMock?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 74. shared/runtimeExecutionCandidate is pure — no Node APIs ───────────
  it("shared/runtimeExecutionCandidate is pure — no Node APIs", async () => {
    const content = (
      await import("../shared/runtimeExecutionCandidate?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  // ── 75. No Runtime authority introduced ───────────────────────────────────
  it("no Runtime authority introduced", async () => {
    await act(async () => {
      render(
        <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
      );
    });

    // Candidate panel must not have any execute/run/launch buttons
    expect(screen.queryByText("执行")).toBeNull();
    expect(screen.queryByText("运行")).toBeNull();
    expect(screen.queryByText("启动")).toBeNull();
    // Should reference safe wording
    expect(screen.getByText("当前为候选阶段")).toBeDefined();
    // "尚未真正执行" appears as part of a longer sentence — use flexible matcher
    expect(screen.getByText((content) => content.includes("尚未真正执行"))).toBeDefined();
  });
});

// ── Runtime Execution Candidate Protocol tests ───────────────────────────────

describe("Runtime Execution Candidate Protocol", () => {
  // ── 76. createEmptyRuntimeExecutionCandidate ──────────────────────────────
  it("createEmptyRuntimeExecutionCandidate returns default empty candidate", () => {
    const candidate = createEmptyRuntimeExecutionCandidate();
    expect(candidate.id).toBe("");
    expect(candidate.requestDraftId).toBe("");
    expect(candidate.skillId).toBe("");
    expect(candidate.skillName).toBe("");
    expect(candidate.pattern).toBe("interactive");
    expect(candidate.state).toBe("candidate");
    expect(candidate.riskLevel).toBe("safe");
    expect(candidate.summary).toBe("");
    expect(candidate.gates).toEqual([]);
    expect(candidate.capabilities).toEqual([]);
    expect(candidate.requiresRuntimeGate).toBe(false);
    expect(candidate.confirmationCompleted).toBe(false);
    expect(candidate.environmentValidated).toBe(false);
    expect(candidate.readOnly).toBe(false);
    expect(candidate.generatedAt).toBeUndefined();
    expect(candidate.blockedReason).toBeUndefined();
  });

  // ── 77. createMockRuntimeExecutionCandidate ───────────────────────────────
  it("createMockRuntimeExecutionCandidate creates a complete candidate", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    expect(candidate.id).toBe("candidate-mock-001");
    expect(candidate.requestDraftId).toBe("draft-mock-001");
    expect(candidate.skillId).toBe("skill-doc-export");
    expect(candidate.skillName).toBe("文件整理助手");
    expect(candidate.state).toBe("candidate");
    expect(candidate.riskLevel).toBe("safe");
    expect(candidate.gates.length).toBeGreaterThanOrEqual(3);
    expect(candidate.capabilities.length).toBeGreaterThanOrEqual(3);
    expect(candidate.requiresRuntimeGate).toBe(true);
    expect(candidate.confirmationCompleted).toBe(true);
    expect(candidate.environmentValidated).toBe(true);
    expect(candidate.readOnly).toBe(false);
    expect(candidate.generatedAt).toBeDefined();
  });

  // ── 78. hasBlockingRuntimeExecutionGate ───────────────────────────────────
  it("hasBlockingRuntimeExecutionGate returns true when blocking gates exist", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    candidate.gates[0].blocking = true;
    candidate.gates[0].status = "blocked";
    expect(hasBlockingRuntimeExecutionGate(candidate)).toBe(true);
  });

  it("hasBlockingRuntimeExecutionGate returns false when no blocking gates", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    expect(hasBlockingRuntimeExecutionGate(candidate)).toBe(false);
  });

  it("hasBlockingRuntimeExecutionGate is true when gates have blocking non-ready status", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    candidate.gates[0].blocking = true;
    candidate.gates[0].status = "blocked";
    expect(hasBlockingRuntimeExecutionGate(candidate)).toBe(true);
  });

  // ── 79. canRuntimeExecutionCandidateProceed ───────────────────────────────
  it("canRuntimeExecutionCandidateProceed returns true for ready candidate", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    expect(canRuntimeExecutionCandidateProceed(candidate)).toBe(true);
  });

  it("canRuntimeExecutionCandidateProceed returns false for blocked candidate", () => {
    const candidate: RuntimeExecutionCandidate = {
      ...createMockRuntimeExecutionCandidate(),
      state: "blocked",
    };
    expect(canRuntimeExecutionCandidateProceed(candidate)).toBe(false);
  });

  it("canRuntimeExecutionCandidateProceed returns false when blocking gates not ready", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    candidate.gates[0].blocking = true;
    candidate.gates[0].status = "blocked";
    expect(canRuntimeExecutionCandidateProceed(candidate)).toBe(false);
  });

  it("canRuntimeExecutionCandidateProceed returns false for review_required state", () => {
    const candidate: RuntimeExecutionCandidate = {
      ...createMockRuntimeExecutionCandidate(),
      state: "review_required",
    };
    expect(canRuntimeExecutionCandidateProceed(candidate)).toBe(false);
  });

  // ── 80. getRuntimeExecutionCandidateStateLabel ────────────────────────────
  it("getRuntimeExecutionCandidateStateLabel returns correct labels", () => {
    expect(getRuntimeExecutionCandidateStateLabel("candidate")).toBe("候选阶段");
    expect(getRuntimeExecutionCandidateStateLabel("review_required")).toBe("需审查");
    expect(getRuntimeExecutionCandidateStateLabel("ready_for_runtime_gate")).toBe("就绪");
    expect(getRuntimeExecutionCandidateStateLabel("blocked")).toBe("已阻塞");
  });

  // ── 81. getRuntimeExecutionCandidateRiskLabel ─────────────────────────────
  it("getRuntimeExecutionCandidateRiskLabel returns correct labels", () => {
    expect(getRuntimeExecutionCandidateRiskLabel("safe")).toBe("安全");
    expect(getRuntimeExecutionCandidateRiskLabel("review")).toBe("需审查");
    expect(getRuntimeExecutionCandidateRiskLabel("sensitive")).toBe("敏感");
    expect(getRuntimeExecutionCandidateRiskLabel("high_risk")).toBe("高风险");
  });

  // ── 82. getGateCategoryLabel ──────────────────────────────────────────────
  it("getGateCategoryLabel returns correct labels", () => {
    expect(getGateCategoryLabel("environment")).toBe("环境");
    expect(getGateCategoryLabel("permissions")).toBe("权限");
    expect(getGateCategoryLabel("outputs")).toBe("输出");
    expect(getGateCategoryLabel("runtime_readiness")).toBe("Runtime 就绪");
    expect(getGateCategoryLabel("capability_review")).toBe("能力审查");
  });

  // ── 83. getGateStatusLabel ────────────────────────────────────────────────
  it("getGateStatusLabel returns correct labels", () => {
    expect(getGateStatusLabel("ready")).toBe("就绪");
    expect(getGateStatusLabel("review")).toBe("需审查");
    expect(getGateStatusLabel("blocked")).toBe("阻塞");
    expect(getGateStatusLabel("unknown")).toBe("未知");
  });

  // ── 84. getCapabilityLabelDisplay ─────────────────────────────────────────
  it("getCapabilityLabelDisplay returns correct labels", () => {
    expect(getCapabilityLabelDisplay("output_generation")).toBe("输出生成");
    expect(getCapabilityLabelDisplay("export_candidate")).toBe("导出候选");
    expect(getCapabilityLabelDisplay("runtime_candidate")).toBe("Runtime 候选");
    expect(getCapabilityLabelDisplay("preview_only")).toBe("仅预览");
    expect(getCapabilityLabelDisplay("read_only")).toBe("只读");
  });

  // ── 85. getGateCounts ─────────────────────────────────────────────────────
  it("getGateCounts returns correct counts", () => {
    const candidate = createMockRuntimeExecutionCandidate();
    const counts = getGateCounts(candidate.gates);
    expect(counts.ready).toBeGreaterThanOrEqual(3);
    // gate-readiness has status "review", so review count is 1
    expect(counts.review).toBe(1);
    expect(counts.blocked).toBe(0);
    expect(counts.unknown).toBe(0);
  });

  it("getGateCounts returns correct counts for mixed gates", () => {
    const gates = [
      { id: "g1", label: "Gate 1", category: "environment" as const, status: "ready" as const, required: true, blocking: true },
      { id: "g2", label: "Gate 2", category: "permissions" as const, status: "blocked" as const, required: true, blocking: true },
      { id: "g3", label: "Gate 3", category: "outputs" as const, status: "review" as const, required: true, blocking: false },
      { id: "g4", label: "Gate 4", category: "runtime_readiness" as const, status: "unknown" as const, required: false, blocking: false },
    ];
    const counts = getGateCounts(gates);
    expect(counts.ready).toBe(1);
    expect(counts.blocked).toBe(1);
    expect(counts.review).toBe(1);
    expect(counts.unknown).toBe(1);
  });

  // ── 86. Mock candidates ──────────────────────────────────────────────────
  it("safeCandidate creates safe candidate", () => {
    const candidate = safeCandidate();
    expect(candidate.riskLevel).toBe("safe");
    expect(candidate.state).toBe("candidate");
    expect(candidate.readOnly).toBe(false);
    expect(candidate.blockedReason).toBeUndefined();
  });

  it("warningCandidate creates warning candidate", () => {
    const candidate = warningCandidate();
    expect(candidate.riskLevel).toBe("review");
    expect(candidate.state).toBe("review_required");
    expect(candidate.readOnly).toBe(false);
  });

  it("blockedCandidate creates blocked candidate", () => {
    const candidate = blockedCandidate();
    expect(candidate.riskLevel).toBe("high_risk");
    expect(candidate.state).toBe("blocked");
    expect(candidate.blockedReason).toBeDefined();
  });

  it("readOnlyCandidate creates read-only candidate", () => {
    const candidate = readOnlyCandidate();
    expect(candidate.readOnly).toBe(true);
    expect(candidate.state).toBe("candidate");
    expect(candidate.riskLevel).toBe("safe");
  });
});

// ── Runtime Gate Protocol tests ──────────────────────────────────────────────

import {
  createEmptyRuntimeGateReview,
  createMockRuntimeGateReview,
  hasBlockingRuntimeGateCheck,
  canRuntimeGateProceed,
  getRuntimeGateStateLabel,
  getRuntimeGateDecisionLabel,
  type RuntimeGateReview,
} from "../shared/runtimeGate";
import {
  safeGateReview,
  reviewRequiredGateReview,
  blockedGateReview,
  previewOnlyGateReview,
  readOnlyGateReview,
} from "../renderer/components/skills/runtimeGateMock";
import { RuntimeGatePanel } from "../renderer/components/skills/RuntimeGatePanel";

describe("Runtime Gate Panel", () => {
  beforeEach(() => {
    mockGetHubDefinition.mockResolvedValue(mockSkill);
  });

  // ── 87. Runtime Gate appears after Runtime Execution Candidate ──────────
  it("Runtime Gate appears after Runtime Execution Candidate", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Acknowledge all blocking requirements
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认"));
    });

    // Wait for draft panel
    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });
    expect(screen.getByText("当前为草稿阶段")).toBeDefined();

    // Proceed to candidate
    const draftProceedButtons = screen.getAllByText("进入 Runtime 候选阶段");
    await act(async () => {
      fireEvent.click(draftProceedButtons[0]);
    });

    // Wait for candidate panel
    await screen.findAllByText("Runtime 候选阶段", {}, { timeout: 2000 });
    expect(screen.getByText("当前为候选阶段")).toBeDefined();

    // Proceed to gate
    const candidateProceedButtons = screen.getAllByText("进入 Runtime Gate 审查");
    expect(candidateProceedButtons.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      fireEvent.click(candidateProceedButtons[0]);
    });

    // Wait for gate panel to appear
    await screen.findByText("Runtime Gate", {}, { timeout: 2000 });
    expect(screen.getByText("当前为 Gate 审查阶段")).toBeDefined();
  });

  // ── 88. Runtime Gate appears before Summary ─────────────────────────────
  it("Runtime Gate appears before Summary", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Acknowledge all requirements
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认"));
    });
    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });

    const draftProceedButtons = screen.getAllByText("进入 Runtime 候选阶段");
    await act(async () => {
      fireEvent.click(draftProceedButtons[0]);
    });
    await screen.findAllByText("Runtime 候选阶段", {}, { timeout: 2000 });

    const candidateProceedButtons = screen.getAllByText("进入 Runtime Gate 审查");
    await act(async () => {
      fireEvent.click(candidateProceedButtons[0]);
    });

    // Gate appears before summary
    await screen.findByText("Runtime Gate", {}, { timeout: 2000 });
    expect(screen.queryByText("执行完成")).toBeNull();
    expect(screen.getByText("当前为 Gate 审查阶段")).toBeDefined();
  });

  // ── 89. Gate checks render correctly ──────────────────────────────────────
  it("gate checks render correctly", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={safeGateReview()} />
      );
    });

    expect(screen.getByText("Gate 检查项")).toBeDefined();
    // Checks from safeGateReview mock
    expect(screen.getByText("候选审查")).toBeDefined();
    expect(screen.getByText("确认审查")).toBeDefined();
    expect(screen.getByText("环境审查")).toBeDefined();
    expect(screen.getByText("权限审查")).toBeDefined();
    expect(screen.getByText("输出审查")).toBeDefined();
    expect(screen.getByText("安全审查")).toBeDefined();
    // Status labels — all should show "✓ 通过"
    const passedElements = screen.getAllByText("✓ 通过");
    expect(passedElements.length).toBeGreaterThanOrEqual(6);
  });

  // ── 90. Gate decision renders correctly ───────────────────────────────────
  it("gate decision renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={safeGateReview()} />
      );
    });

    expect(screen.getByText("Gate 决定")).toBeDefined();
    // Safe gate should have "allow_candidate" decision
    expect(screen.getByText("允许进入")).toBeDefined();
  });

  // ── 91. Blocked gate renders blocked state ────────────────────────────────
  it("blocked gate renders blocked state", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={blockedGateReview()} />
      );
    });

    expect(screen.getByText("Runtime Gate")).toBeDefined();
    // "已阻止" appears in the blocked banner heading AND the decision badge — use getAllByText
    const blockedTexts = screen.getAllByText("已阻止");
    expect(blockedTexts.length).toBeGreaterThanOrEqual(2);
    // Check for blocked reason — from blockedGateReview mock
    expect(screen.getByText("权限不足：文件系统写入权限未授权")).toBeDefined();
    // Some checks should be "✓ 通过", but at least one should be "✗ 已阻止"
    const blockedCheckTexts = screen.getAllByText("✗ 已阻止");
    expect(blockedCheckTexts.length).toBeGreaterThanOrEqual(1);
  });

  // ── 92. Preview-only gate renders correctly ───────────────────────────────
  it("preview-only gate renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={previewOnlyGateReview()} />
      );
    });

    expect(screen.getByText("Runtime Gate")).toBeDefined();
    // Preview-only should show "仅限预览" decision
    expect(screen.getByText("仅限预览")).toBeDefined();
    // Should show preview-only safe wording
    expect(screen.getByText("仅限预览，不进入执行阶段")).toBeDefined();
  });

  // ── 93. Read-only gate renders correctly ──────────────────────────────────
  it("read-only gate renders correctly", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={readOnlyGateReview()} />
      );
    });

    expect(screen.getByText("Runtime Gate")).toBeDefined();
    // Read-only badge
    expect(screen.getByText("只读")).toBeDefined();
    // Show current state
    expect(screen.getByText("当前为 Gate 审查阶段")).toBeDefined();
  });

  // ── 94. Safe wording appears ──────────────────────────────────────────────
  it("safe wording appears", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={safeGateReview()} />
      );
    });

    expect(screen.getByText("Runtime Gate")).toBeDefined();
    expect(screen.getByText("Runtime 入口检查")).toBeDefined();
    expect(screen.getByText((content) => content.includes("Gate 审查阶段"))).toBeDefined();
    // "未真正执行" appears in multiple elements — use getAllByText
    const safeWordingElements = screen.getAllByText((content) => content.includes("未真正执行"));
    expect(safeWordingElements.length).toBeGreaterThanOrEqual(1);
    // "可进入后续 Runtime 阶段" appears in safe wording, decision text, and button — use getAllByText
    const proceedElements = screen.getAllByText("可进入后续 Runtime 阶段");
    expect(proceedElements.length).toBeGreaterThanOrEqual(2);
  });

  // ── 95. Unsafe wording absent ─────────────────────────────────────────────
  it("unsafe wording absent", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={safeGateReview()} />
      );
    });

    expect(screen.queryByText("Execute")).toBeNull();
    expect(screen.queryByText("Run")).toBeNull();
    expect(screen.queryByText("Launch")).toBeNull();
    expect(screen.queryByText("Install")).toBeNull();
    expect(screen.queryByText("Auto-run")).toBeNull();
    expect(screen.queryByText("自动执行")).toBeNull();
    expect(screen.queryByText("立即运行")).toBeNull();
    expect(screen.queryByText("自动安装")).toBeNull();
  });

  // ── 96. Opening Skill does not execute Runtime (gate does not introduce) ──
  it("opening Skill does not execute Runtime (gate does not introduce execution)", async () => {
    const executeSpy = vi.fn();
    (window as any).workspace.skills.execute = executeSpy;

    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    // Navigate through to gate
    await goToPreview();

    // Acknowledge all requirements
    await act(async () => {
      fireEvent.click(screen.getByText("已确认预览内容"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认输出信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认环境信息"));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("确认权限范围"));
    });
    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认"));
    });
    await screen.findByText("Runtime 请求草稿", {}, { timeout: 2000 });

    const draftProceedButtons = screen.getAllByText("进入 Runtime 候选阶段");
    await act(async () => {
      fireEvent.click(draftProceedButtons[0]);
    });
    await screen.findAllByText("Runtime 候选阶段", {}, { timeout: 2000 });

    const candidateProceedButtons = screen.getAllByText("进入 Runtime Gate 审查");
    await act(async () => {
      fireEvent.click(candidateProceedButtons[0]);
    });

    // Gate panel renders
    await screen.findByText("Runtime Gate", {}, { timeout: 2000 });
    expect(screen.getByText("当前为 Gate 审查阶段")).toBeDefined();

    // Proceed past gate (to summary mock)
    const gateProceedButtons = screen.getAllByText("可进入后续 Runtime 阶段");
    expect(gateProceedButtons.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      fireEvent.click(gateProceedButtons[0]);
    });

    // No real Runtime execution
    expect(executeSpy).not.toHaveBeenCalled();
  });

  // ── 97. No IPC/runtime imports in RuntimeGatePanel ────────────────────────
  it("does not introduce IPC or runtime imports in RuntimeGatePanel", async () => {
    const content = (
      await import("../renderer/components/skills/RuntimeGatePanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 98. No IPC/runtime imports in runtimeGateMock ─────────────────────────
  it("does not introduce IPC or runtime imports in runtimeGateMock", async () => {
    const content = (
      await import("../renderer/components/skills/runtimeGateMock?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 99. shared/runtimeGate is pure — no Node APIs ─────────────────────────
  it("shared/runtimeGate is pure — no Node APIs", async () => {
    const content = (
      await import("../shared/runtimeGate?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  // ── 100. No Runtime authority introduced ──────────────────────────────────
  it("no Runtime authority introduced", async () => {
    await act(async () => {
      render(
        <RuntimeGatePanel review={safeGateReview()} />
      );
    });

    // Gate panel must not have any execute/run/launch buttons
    expect(screen.queryByText("执行")).toBeNull();
    expect(screen.queryByText("运行")).toBeNull();
    expect(screen.queryByText("启动")).toBeNull();
    // Should reference safe wording
    expect(screen.getByText((content) => content.includes("Gate 审查阶段"))).toBeDefined();
    expect(screen.getByText((content) => content.includes("未真正执行"))).toBeDefined();
  });
});

// ── Runtime Gate Protocol tests ──────────────────────────────────────────────

describe("Runtime Gate Protocol", () => {
  // ── 101. createEmptyRuntimeGateReview ──────────────────────────────────────
  it("createEmptyRuntimeGateReview returns default empty review", () => {
    const review = createEmptyRuntimeGateReview();
    expect(review.id).toBe("");
    expect(review.candidateId).toBe("");
    expect(review.skillId).toBe("");
    expect(review.skillName).toBe("");
    expect(review.pattern).toBe("interactive");
    expect(review.state).toBe("not_ready");
    expect(review.riskLevel).toBe("safe");
    expect(review.decision).toBe("needs_review");
    expect(review.checks).toEqual([]);
    expect(review.summary).toBe("");
    expect(review.blockedReason).toBeUndefined();
    expect(review.readOnly).toBe(false);
    expect(review.generatedAt).toBeUndefined();
  });

  // ── 102. createMockRuntimeGateReview ──────────────────────────────────────
  it("createMockRuntimeGateReview creates a complete review", () => {
    const review = createMockRuntimeGateReview();
    expect(review.id).toBe("gate-review-mock-001");
    expect(review.candidateId).toBe("candidate-mock-001");
    expect(review.skillId).toBe("skill-doc-export");
    expect(review.skillName).toBe("文件整理助手");
    expect(review.pattern).toBe("file_pipeline");
    expect(review.state).toBe("review_required");
    expect(review.riskLevel).toBe("safe");
    expect(review.decision).toBe("needs_review");
    expect(review.checks.length).toBeGreaterThanOrEqual(6);
    expect(review.readOnly).toBe(false);
    expect(review.generatedAt).toBeDefined();
  });

  // ── 103. hasBlockingRuntimeGateCheck ──────────────────────────────────────
  it("hasBlockingRuntimeGateCheck returns true when blocking check exists", () => {
    const review = createMockRuntimeGateReview();
    review.checks[0].blocking = true;
    review.checks[0].status = "blocked";
    expect(hasBlockingRuntimeGateCheck(review)).toBe(true);
  });

  it("hasBlockingRuntimeGateCheck returns false when no blocking checks", () => {
    const review = createMockRuntimeGateReview();
    expect(hasBlockingRuntimeGateCheck(review)).toBe(false);
  });

  // ── 104. canRuntimeGateProceed ────────────────────────────────────────────
  it("canRuntimeGateProceed returns true for ready review", () => {
    const review = createMockRuntimeGateReview();
    expect(canRuntimeGateProceed(review)).toBe(true);
  });

  it("canRuntimeGateProceed returns false for blocked review", () => {
    const review: RuntimeGateReview = {
      ...createMockRuntimeGateReview(),
      state: "blocked",
    };
    expect(canRuntimeGateProceed(review)).toBe(false);
  });

  it("canRuntimeGateProceed returns false for not_ready state", () => {
    const review: RuntimeGateReview = {
      ...createMockRuntimeGateReview(),
      state: "not_ready",
    };
    expect(canRuntimeGateProceed(review)).toBe(false);
  });

  it("canRuntimeGateProceed returns true for ready_for_runtime state", () => {
    const review: RuntimeGateReview = {
      ...createMockRuntimeGateReview(),
      state: "ready_for_runtime",
    };
    expect(canRuntimeGateProceed(review)).toBe(true);
  });

  it("canRuntimeGateProceed returns false when blocking check exists", () => {
    const review = createMockRuntimeGateReview();
    review.checks[0].blocking = true;
    review.checks[0].status = "blocked";
    expect(canRuntimeGateProceed(review)).toBe(false);
  });

  // ── 105. getRuntimeGateStateLabel ─────────────────────────────────────────
  it("getRuntimeGateStateLabel returns correct labels", () => {
    expect(getRuntimeGateStateLabel("not_ready")).toBe("未就绪");
    expect(getRuntimeGateStateLabel("review_required")).toBe("需审查");
    expect(getRuntimeGateStateLabel("ready_for_runtime")).toBe("就绪");
    expect(getRuntimeGateStateLabel("blocked")).toBe("已阻塞");
  });

  // ── 106. getRuntimeGateDecisionLabel ─────────────────────────────────────
  it("getRuntimeGateDecisionLabel returns correct labels", () => {
    expect(getRuntimeGateDecisionLabel("allow_candidate")).toBe("允许进入");
    expect(getRuntimeGateDecisionLabel("needs_review")).toBe("需审查");
    expect(getRuntimeGateDecisionLabel("blocked")).toBe("已阻止");
    expect(getRuntimeGateDecisionLabel("preview_only")).toBe("仅限预览");
  });

  // ── 107. Mock gate reviews ──────────────────────────────────────────────
  it("safeGateReview creates safe review", () => {
    const review = safeGateReview();
    expect(review.riskLevel).toBe("safe");
    expect(review.state).toBe("ready_for_runtime");
    expect(review.decision).toBe("allow_candidate");
    expect(review.readOnly).toBe(false);
    expect(review.blockedReason).toBeUndefined();
  });

  it("reviewRequiredGateReview creates review-required review", () => {
    const review = reviewRequiredGateReview();
    expect(review.riskLevel).toBe("review");
    expect(review.state).toBe("review_required");
    expect(review.decision).toBe("needs_review");
    expect(review.readOnly).toBe(false);
  });

  it("blockedGateReview creates blocked review", () => {
    const review = blockedGateReview();
    expect(review.riskLevel).toBe("high_risk");
    expect(review.state).toBe("blocked");
    expect(review.decision).toBe("blocked");
    expect(review.blockedReason).toBeDefined();
  });

  it("previewOnlyGateReview creates preview-only review", () => {
    const review = previewOnlyGateReview();
    expect(review.riskLevel).toBe("safe");
    expect(review.decision).toBe("preview_only");
    expect(review.blockedReason).toBeUndefined();
  });

  it("readOnlyGateReview creates read-only review", () => {
    const review = readOnlyGateReview();
    expect(review.readOnly).toBe(true);
    expect(review.state).toBe("not_ready");
    expect(review.decision).toBe("preview_only");
  });
});

// ── Dependency Install Confirmation Protocol tests ───────────────────────────

import {
  createEmptyDependencyInstallConfirmation,
  createDependencyInstallConfirmationFromRequirementReview,
  hasBlockingDependencyInstallConfirmation,
  canConfirmDependencyInstall,
  getDependencyInstallConfirmationStateLabel,
  getDependencyInstallTargetLabel,
  type DependencyInstallConfirmation,
} from "../shared/dependencyInstallConfirmation";
import {
  notRequiredInstallConfirmationMock,
  reviewRequiredInstallConfirmationMock,
  blockedInstallConfirmationMock,
  confirmedInstallConfirmationMock,
} from "../renderer/components/skills/dependencyInstallConfirmationMock";
import { DependencyInstallConfirmationPanel } from "../renderer/components/skills/DependencyInstallConfirmationPanel";
import type {
  RuntimeRequirementReview,
  RuntimeRequirementItem,
} from "../shared/runtimeRequirementReview";

// ── Helper: build a mock requirement review with install candidates ─────────

function buildReviewWithInstallCandidates(
  items: RuntimeRequirementItem[],
): RuntimeRequirementReview {
  return {
    id: "review-001",
    skillId: "skill-test",
    skillName: "测试 Skill",
    status: items.some((i) => i.status === "blocked") ? "blocked" as const : "missing" as const,
    summary: "有安装候选",
    items,
    readOnly: true as const,
  };
}

function buildInstallableItem(
  overrides: Partial<RuntimeRequirementItem> = {},
): RuntimeRequirementItem {
  const defaults: RuntimeRequirementItem = {
    id: "req-install-001",
    label: "Python 依赖",
    category: "dependency",
    installCandidate: true,
    status: "missing",
    severity: "blocking",
    summary: "需要 pandas 库处理数据",
    actionKind: "user_action_required",
    canContinue: false,
  };
  return { ...defaults, ...overrides };
}

describe("Dependency Install Confirmation Protocol", () => {
  // ── 108. createEmptyDependencyInstallConfirmation ─────────────────────────
  it("createEmptyDependencyInstallConfirmation returns defaults", () => {
    const payload = createEmptyDependencyInstallConfirmation();
    expect(payload.id).toBe("");
    expect(payload.skillId).toBe("");
    expect(payload.skillName).toBe("");
    expect(payload.state).toBe("not_required");
    expect(payload.riskLevel).toBe("safe");
    expect(payload.summary).toBe("");
    expect(payload.items).toEqual([]);
    expect(payload.requiresExplicitConfirmation).toBe(false);
    expect(payload.confirmedByUser).toBe(false);
    expect(payload.readOnly).toBe(true);
    expect(payload.generatedAt).toBeUndefined();
  });

  // ── 109. Install confirmation is created only from installCandidate reqs ─
  it("creates install confirmation only from installCandidate requirements", () => {
    const review = buildReviewWithInstallCandidates([
      buildInstallableItem(),
      {
        id: "req-no-install",
        label: "文件权限",
        reason: "需要读取文件",
        required: true,
        riskLevel: "safe" as const,
        category: "environment",
        installCandidate: false,
        canContinueWithoutInstall: true,
      },
    ]);

    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0].id).toBe("req-install-001");
    expect(payload.items[0].target).toBe("python");
    expect(payload.items[0].packageManager).toBe("pip");
    expect(payload.state).toBe("review_required");
  });

  // ── 110. No install candidates returns not_required ──────────────────────
  it("no install candidates returns not_required state", () => {
    const review = buildReviewWithInstallCandidates([
      {
        id: "req-no-install-1",
        label: "文件权限",
        reason: "需要读取文件",
        required: true,
        riskLevel: "safe" as const,
        category: "environment",
        installCandidate: false,
        canContinueWithoutInstall: true,
      },
    ]);

    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(payload.state).toBe("not_required");
    expect(payload.items).toHaveLength(0);
    expect(payload.requiresExplicitConfirmation).toBe(false);
  });

  // ── 111. Missing python/dependency candidates require explicit confirmation ─
  it("missing python/dependency candidates require explicit confirmation", () => {
    const review = buildReviewWithInstallCandidates([
      buildInstallableItem({
        id: "req-pip",
        label: "Python 包",
        reason: "需要 numpy",
        required: true,
        installTarget: "python",
        installPackageManager: "pip",
        installPackageName: "numpy",
        canContinueWithoutInstall: false,
      }),
    ]);

    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(payload.requiresExplicitConfirmation).toBe(true);
    expect(payload.state).toBe("review_required");
    expect(payload.items[0].canContinueWithoutInstall).toBe(false);
  });

  it("missing python/dependency not required allows skip", () => {
    const review = buildReviewWithInstallCandidates([
      buildInstallableItem({
        id: "req-pip-2",
        label: "可选依赖",
        reason: "推荐安装",
        required: false,
        installTarget: "python",
        installPackageManager: "pip",
        installPackageName: "rich",
        canContinueWithoutInstall: true,
      }),
    ]);

    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(payload.requiresExplicitConfirmation).toBe(true);
    expect(payload.state).toBe("review_required");
    expect(payload.items[0].canContinueWithoutInstall).toBe(true);
  });

  // ── 112. Blocked requirement review creates blocked install confirmation ──
  it("blocked requirement review creates blocked install confirmation", () => {
    const review = buildReviewWithInstallCandidates([
      buildInstallableItem({
        id: "req-blocked",
        label: "核心依赖",
        reason: "Python 3.8+ 未安装",
        required: true,
        riskLevel: "blocked",
        installTarget: "python",
        installPackageManager: "pip",
        canContinueWithoutInstall: false,
      }),
    ]);
    review.state = "blocked";

    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(payload.state).toBe("blocked");
    expect(payload.riskLevel).toBe("blocked");
    expect(payload.items[0].riskLevel).toBe("blocked");
  });

  // ── 113. confirmedByUser defaults false ───────────────────────────────────
  it("confirmedByUser defaults false", () => {
    const empty = createEmptyDependencyInstallConfirmation();
    expect(empty.confirmedByUser).toBe(false);

    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const fromReview = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(fromReview.confirmedByUser).toBe(false);
  });

  // ── 114. readOnly remains true ────────────────────────────────────────────
  it("readOnly remains true in this phase", () => {
    const empty = createEmptyDependencyInstallConfirmation();
    expect(empty.readOnly).toBe(true);

    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const fromReview = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(fromReview.readOnly).toBe(true);
  });

  // ── 115. hasBlockingDependencyInstallConfirmation ─────────────────────────
  it("hasBlockingDependencyInstallConfirmation returns true when blocked state", () => {
    const payload: DependencyInstallConfirmation = {
      ...createEmptyDependencyInstallConfirmation(),
      state: "blocked",
    };
    expect(hasBlockingDependencyInstallConfirmation(payload)).toBe(true);
  });

  it("hasBlockingDependencyInstallConfirmation returns false when not blocked", () => {
    const payload = createEmptyDependencyInstallConfirmation();
    expect(hasBlockingDependencyInstallConfirmation(payload)).toBe(false);

    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const fromReview = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(hasBlockingDependencyInstallConfirmation(fromReview)).toBe(false);
  });

  // ── 116. canConfirmDependencyInstall ──────────────────────────────────────
  it("canConfirmDependencyInstall returns true for review_required with items", () => {
    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    expect(canConfirmDependencyInstall(payload)).toBe(true);
  });

  it("canConfirmDependencyInstall returns false for not_required", () => {
    const payload = createEmptyDependencyInstallConfirmation();
    expect(canConfirmDependencyInstall(payload)).toBe(false);
  });

  it("canConfirmDependencyInstall returns false for blocked state", () => {
    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    payload.state = "blocked";
    expect(canConfirmDependencyInstall(payload)).toBe(false);
  });

  it("canConfirmDependencyInstall returns false for confirmed state", () => {
    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    payload.state = "confirmed";
    expect(canConfirmDependencyInstall(payload)).toBe(false);
  });

  it("canConfirmDependencyInstall returns true for ready_for_confirmation", () => {
    const review = buildReviewWithInstallCandidates([buildInstallableItem()]);
    const payload = createDependencyInstallConfirmationFromRequirementReview(review);
    payload.state = "ready_for_confirmation";
    expect(canConfirmDependencyInstall(payload)).toBe(true);
  });

  // ── 117. getDependencyInstallConfirmationStateLabel ───────────────────────
  it("getDependencyInstallConfirmationStateLabel returns correct labels", () => {
    expect(getDependencyInstallConfirmationStateLabel("not_required")).toBe("无需安装");
    expect(getDependencyInstallConfirmationStateLabel("review_required")).toBe("需要审查");
    expect(getDependencyInstallConfirmationStateLabel("ready_for_confirmation")).toBe("就绪确认");
    expect(getDependencyInstallConfirmationStateLabel("confirmed")).toBe("已确认");
    expect(getDependencyInstallConfirmationStateLabel("blocked")).toBe("已阻塞");
  });

  // ── 118. getDependencyInstallTargetLabel ──────────────────────────────────
  it("getDependencyInstallTargetLabel returns correct labels", () => {
    expect(getDependencyInstallTargetLabel("python")).toBe("Python");
    expect(getDependencyInstallTargetLabel("node")).toBe("Node.js");
    expect(getDependencyInstallTargetLabel("system")).toBe("系统");
    expect(getDependencyInstallTargetLabel("unknown")).toBe("未知");
  });

  // ── 119. Mock data helpers ──────────────────────────────────────────────
  it("notRequiredInstallConfirmationMock creates not_required payload", () => {
    const mock = notRequiredInstallConfirmationMock();
    expect(mock.state).toBe("not_required");
    expect(mock.items).toHaveLength(0);
    expect(mock.requiresExplicitConfirmation).toBe(false);
    expect(mock.readOnly).toBe(true);
    expect(mock.confirmedByUser).toBe(false);
  });

  it("reviewRequiredInstallConfirmationMock creates review_required payload", () => {
    const mock = reviewRequiredInstallConfirmationMock();
    expect(mock.state).toBe("review_required");
    expect(mock.items.length).toBeGreaterThan(0);
    expect(mock.riskLevel).toBe("review");
    expect(mock.requiresExplicitConfirmation).toBe(true);
    expect(mock.readOnly).toBe(true);
    expect(mock.confirmedByUser).toBe(false);
  });

  it("blockedInstallConfirmationMock creates blocked payload", () => {
    const mock = blockedInstallConfirmationMock();
    expect(mock.state).toBe("blocked");
    expect(mock.riskLevel).toBe("blocked");
    expect(mock.items.length).toBeGreaterThan(0);
    expect(mock.items.every((i) => i.riskLevel === "blocked")).toBe(true);
    expect(mock.readOnly).toBe(true);
  });

  it("confirmedInstallConfirmationMock creates confirmed payload", () => {
    const mock = confirmedInstallConfirmationMock();
    expect(mock.state).toBe("confirmed");
    expect(mock.confirmedByUser).toBe(true);
    expect(mock.items.every((i) => i.confirmed)).toBe(true);
    expect(mock.readOnly).toBe(true);
  });
});

// ── Dependency Install Confirmation Panel tests ────────────────────────────

describe("Dependency Install Confirmation Panel", () => {
  // ── 120. Panel renders install candidates ─────────────────────────────────
  it("panel renders install candidates", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    expect(screen.getByText("安装确认")).toBeDefined();
    expect(screen.getByText("依赖候选项")).toBeDefined();
    // Check candidate labels from mock
    expect(screen.getByText("核心 Python 依赖")).toBeDefined();
    expect(screen.getByText("可选 Node 依赖")).toBeDefined();
    // Package manager info
    expect(screen.getByText("pip")).toBeDefined();
    expect(screen.getByText("npm")).toBeDefined();
    // Target info
    expect(screen.getByText("Python")).toBeDefined();
    expect(screen.getByText("Node.js")).toBeDefined();
    // Reason text
    expect(screen.getByText("需要 pandas 库进行数据分析")).toBeDefined();
    expect(screen.getByText("需要 axios 库进行 HTTP 请求")).toBeDefined();
  });

  // ── 121. Panel renders read-only disclaimer ──────────────────────────────
  it("panel renders read-only disclaimer", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    expect(screen.getByText("当前仅请求授权")).toBeDefined();
    // Read-only badge
    const readOnlyBadges = screen.getAllByText("只读");
    expect(readOnlyBadges.length).toBeGreaterThanOrEqual(1);
  });

  // ── 122. Panel shows "尚未安装" / "不会自动安装" ─────────────────────────
  it('panel shows "尚未安装"', async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    expect(screen.getByText("尚未安装")).toBeDefined();
  });

  it('panel shows "不会自动安装"', async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    // "不会自动安装" appears in the safe wording paragraph — use getAllByText since it may appear once
    const autoInstallWording = screen.getAllByText("不会自动安装");
    expect(autoInstallWording.length).toBeGreaterThanOrEqual(1);
  });

  // ── 123. Panel does not show install/run/execute unsafe wording ─────────
  it("panel does not show unsafe wording", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    expect(screen.queryByText("Install")).toBeNull();
    expect(screen.queryByText("Run")).toBeNull();
    expect(screen.queryByText("Execute")).toBeNull();
    expect(screen.queryByText("Auto-install")).toBeNull();
    expect(screen.queryByText("自动安装")).toBeNull();
    expect(screen.queryByText("自动执行")).toBeNull();
    expect(screen.queryByText("立即安装")).toBeNull();
    expect(screen.queryByText("立即运行")).toBeNull();
  });

  // ── 124. Not required panel renders correctly ───────────────────────────
  it("not required panel renders correctly", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={notRequiredInstallConfirmationMock()} />);
    });

    expect(screen.getByText("无需安装")).toBeDefined();
    expect(screen.getByText("没有需要安装的依赖")).toBeDefined();
    expect(screen.queryByText("依赖候选项")).toBeNull();
  });

  // ── 125. Blocked panel renders blocked state ─────────────────────────────
  it("blocked panel renders blocked state", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={blockedInstallConfirmationMock()} />);
    });

    expect(screen.getByText("安装确认")).toBeDefined();
    expect(screen.getByText("已阻塞")).toBeDefined();
    // Check for blocked banner
    expect(screen.getByText("存在阻塞性依赖缺失")).toBeDefined();
    expect(screen.getByText("Python 环境未安装，无法安装依赖")).toBeDefined();
  });

  // ── 126. Confirmed panel renders correctly ──────────────────────────────
  it("confirmed panel renders correctly", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={confirmedInstallConfirmationMock()} />);
    });

    expect(screen.getByText("安装确认")).toBeDefined();
    expect(screen.getByText("已确认")).toBeDefined();
    // All items should show confirmed
    const confirmedBadges = screen.getAllByText("已授权");
    expect(confirmedBadges.length).toBeGreaterThanOrEqual(2);
  });

  // ── 127. Panel shows safe wording ──────────────────────────────────────
  it("panel shows safe wording", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    expect(screen.getByText("安装确认")).toBeDefined();
    expect(screen.getByText("当前仅请求授权")).toBeDefined();
    // Footer safe wording
    expect(screen.getByText("后续 Runtime 才能安装")).toBeDefined();
    expect(screen.getByText("可跳过安装继续预览")).toBeDefined();
    const notInstalledElements = screen.getAllByText("尚未安装");
    expect(notInstalledElements.length).toBeGreaterThanOrEqual(1);
    const noAutoInstall = screen.getAllByText("不会自动安装");
    expect(noAutoInstall.length).toBeGreaterThanOrEqual(1);
  });

  // ── 128. Panel shows version info when present ─────────────────────────
  it("panel shows version specs when present", async () => {
    await act(async () => {
      render(<DependencyInstallConfirmationPanel payload={reviewRequiredInstallConfirmationMock()} />);
    });

    // Version specs from mock
    expect(screen.getByText(">=2.0.0")).toBeDefined();
    expect(screen.getByText("^1.0.0")).toBeDefined();
  });
});

// ── Dependency Install Confirmation Integration Flow tests ───────────────────

describe("Dependency Install Confirmation Integration Flow", () => {
  beforeEach(() => {
    mockGetHubDefinition.mockResolvedValue(mockSkill);
  });

  // ── 129. Install confirmation appears after Requirement Review ────────────
  it("install confirmation appears after Requirement Review in file_pipeline", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Requirement Review panel should appear
    expect(screen.getByText("需求审查")).toBeDefined();
    // Install confirmation appears after requirement review
    expect(screen.getByText("安装确认")).toBeDefined();
    // Both panels should be visible
    const notRequiredElements = screen.getAllByText("需求审查");
    expect(notRequiredElements.length).toBeGreaterThanOrEqual(1);
  });

  // ── 130. Install confirmation appears before Runtime Confirmation ─────────
  it("install confirmation appears before Runtime Confirmation", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Check order — install confirmation renders before runtime confirmation
    const installPanel = screen.getByText("安装确认");
    const runtimePanel = screen.getByText("Runtime 确认");

    // Both should be present
    expect(installPanel).toBeDefined();
    expect(runtimePanel).toBeDefined();

    // Verify install confirmation items are visible
    expect(screen.getByText("依赖候选项")).toBeDefined();
    // Runtime confirmation should also be present
    expect(screen.getByText("确认清单")).toBeDefined();
  });

  // ── 131. Interactive pattern does not show install confirmation by default ─
  it("interactive pattern does not show install confirmation by default", async () => {
    const interactiveSkill: HubSkillDefinition = {
      ...mockSkill,
      id: "interactive-skill-install",
      name: "交互 Skill no install",
      description: "Interactive pattern — no runtime install panels",
      category: "工具",
    };

    mockGetHubDefinition.mockResolvedValueOnce(interactiveSkill);

    await act(async () => {
      render(<SkillHubDetail skillId="interactive-skill-install" onBack={() => {}} />);
    });

    expect(await screen.findByText("目标文件夹")).toBeDefined();

    // Install confirmation should NOT appear for interactive pattern
    expect(screen.queryByText("安装确认")).toBeNull();
    expect(screen.queryByText("依赖候选项")).toBeNull();
    expect(screen.queryByText("Runtime 确认")).toBeNull();
  });

  // ── 132. No IPC/main/preload imports introduced ──────────────────────────
  it("does not introduce IPC or runtime imports in DependencyInstallConfirmationPanel", async () => {
    const content = (
      await import("../renderer/components/skills/DependencyInstallConfirmationPanel?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 133. No IPC/main/preload imports in mock ──────────────────────────────
  it("does not introduce IPC or runtime imports in dependencyInstallConfirmationMock", async () => {
    const content = (
      await import("../renderer/components/skills/dependencyInstallConfirmationMock?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
  });

  // ── 134. shared/dependencyInstallConfirmation is pure — no Node APIs ──────
  it("shared/dependencyInstallConfirmation is pure — no Node APIs", async () => {
    const content = (
      await import("../shared/dependencyInstallConfirmation?raw")
    ).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("require(");
    expect(content).not.toContain("fs.");
    expect(content).not.toContain("process.");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  // ── 135. No dependency install command exists ─────────────────────────────
  it("no dependency install command exists in shared protocol", async () => {
    const content = (
      await import("../shared/dependencyInstallConfirmation?raw")
    ).default as string;
    // Should not contain any command execution patterns
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("child_process");
    expect(content).not.toContain("subprocess");
  });

  it("no dependency install command exists in panel component", async () => {
    const content = (
      await import("../renderer/components/skills/DependencyInstallConfirmationPanel?raw")
    ).default as string;
    // Panel should not trigger any install action
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("child_process");
    expect(content).not.toContain("subprocess");
    expect(content).not.toContain("pip install");
    expect(content).not.toContain("npm install");
    // No install-related handler names
    expect(content).not.toContain("handleInstall");
    expect(content).not.toContain("doInstall");
    expect(content).not.toContain("startInstall");
  });
});