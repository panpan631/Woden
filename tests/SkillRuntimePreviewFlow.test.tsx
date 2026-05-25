/**
 * Phase Skill-Runtime-Preview-Flow-v0 — Renderer UI tests
 *
 * Tests:
 * - input form renders
 * - 预览操作 button renders
 * - preview panel appears
 * - confirmation button appears after preview
 * - summary panel appears after confirmation
 * - Runtime placeholder statuses render
 * - no direct execution labels: 自动运行, 立即执行, Auto Run
 * - no IPC/runtime imports introduced
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SkillHubDetail } from "../renderer/components/skills/SkillHubDetail";
import type { HubSkillDefinition } from "../shared/skills/types";
import { buildMockPreview, getDefaultStatuses } from "../renderer/components/skills/RuntimePreviewPanel";
import { buildMockSummary } from "../renderer/components/skills/ExecutionSummaryPanel";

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
    expect(screen.getByText("知识库上下文")).toBeDefined();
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
    expect(screen.getByText("遍历文件夹")).toBeDefined();
    expect(screen.getByText("检测文件")).toBeDefined();
    expect(screen.getByText("输出文件")).toBeDefined();
    expect(screen.getByText("执行方式")).toBeDefined();
    expect(screen.getByText("风险等级")).toBeDefined();
    expect(screen.getByText("不会执行")).toBeDefined();
    expect(screen.getByText("Runtime 状态")).toBeDefined();
  });

  // ── 4. Confirmation button appears after preview ───────────────────────────
  it("confirmation button appears after preview", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    const confirmButton = screen.getByText("确认执行");
    expect(confirmButton).toBeDefined();
    expect(confirmButton.tagName.toLowerCase()).toBe("button");
  });

  // ── 5. Summary panel appears after confirmation ────────────────────────────
  it("summary panel appears after confirmation", async () => {
    // Render and navigate to preview using real timers first
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    // Now switch to fake timers for the confirmation setTimeout
    vi.useFakeTimers();

    const confirmButton = screen.getByText("确认执行");
    await act(async () => {
      fireEvent.click(confirmButton);
    });

    // Advance timers to simulate execution delay (600ms in handleConfirm)
    await act(async () => {
      vi.advanceTimersByTime(700);
    });

    expect(screen.getAllByText("执行结果").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("操作已完成")).toBeDefined();
    expect(screen.getByText("执行完成")).toBeDefined();
    expect(screen.getByText("已读取")).toBeDefined();
    expect(screen.getByText("保存位置")).toBeDefined();
    expect(screen.getByText("执行耗时")).toBeDefined();

    vi.useRealTimers();
  });

  // ── 6. Runtime placeholder statuses render ─────────────────────────────────
  it("Runtime placeholder statuses render", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("Python 环境：✓")).toBeDefined();
    expect(screen.getByText("Sandbox：✓")).toBeDefined();
    expect(screen.getByText("文件权限：✓")).toBeDefined();
  });

  // ── 7. No direct execution labels ──────────────────────────────────────────
  it("no direct execution labels present", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    expect(screen.queryByText("自动运行")).toBeNull();
    expect(screen.queryByText("立即执行")).toBeNull();
    expect(screen.queryByText("Auto Run")).toBeNull();

    await goToPreview();

    expect(screen.queryByText("自动运行")).toBeNull();
  });

  // ── 8. No IPC/runtime imports introduced ───────────────────────────────────
  it("does not introduce IPC or runtime imports in SkillHubDetail", async () => {
    const content = (await import("../renderer/components/skills/SkillHubDetail?raw")).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
  });

  it("does not introduce IPC or runtime imports in RuntimePreviewPanel", async () => {
    const content = (await import("../renderer/components/skills/RuntimePreviewPanel?raw")).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
  });

  it("does not introduce IPC or runtime imports in ExecutionSummaryPanel", async () => {
    const content = (await import("../renderer/components/skills/ExecutionSummaryPanel?raw")).default as string;
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain("contextBridge");
  });

  // ── 9. Preview must appear before confirmation ─────────────────────────────
  it("preview appears before confirmation", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    expect(screen.queryByText("确认执行")).toBeNull();
    expect(screen.queryByText("Runtime 预览")).toBeNull();

    await goToPreview();

    expect(screen.getByText("Runtime 预览")).toBeDefined();
    expect(screen.getByText("确认执行")).toBeDefined();
  });

  // ── 10. Confirmation before execution summary ──────────────────────────────
  it("confirmation appears before execution summary", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.queryByText("执行完成")).toBeNull();
  });

  // ── 11. User must understand what will happen ─────────────────────────────
  it("preview shows what files are touched", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText(/个 .txt 文件/)).toBeDefined();
    expect(screen.getByText("遍历文件夹")).toBeDefined();
    expect(screen.getByText("只读 + 新建输出")).toBeDefined();
  });

  // ── 12. Preview shows what will NOT happen ────────────────────────────────
  it("preview shows what will NOT happen", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("删除原文件")).toBeDefined();
    expect(screen.getByText("覆盖原文件")).toBeDefined();
  });

  // ── 13. Back to input works ────────────────────────────────────────────────
  it("back to input returns to form", async () => {
    await act(async () => {
      render(<SkillHubDetail skillId="doc_export" onBack={() => {}} />);
    });

    await goToPreview();

    expect(screen.getByText("Runtime 预览")).toBeDefined();

    const backButton = screen.getByText("返回修改输入");
    await act(async () => {
      fireEvent.click(backButton);
    });

    expect(screen.getByText("目标文件夹")).toBeDefined();
    expect(screen.queryByText("Runtime 预览")).toBeNull();
  });

  // ── 14. buildMockPreview helper ────────────────────────────────────────────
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

  // ── 15. buildMockSummary helper ────────────────────────────────────────────
  it("buildMockSummary creates correct summary data", () => {
    const summary = buildMockSummary("merged_output.txt", "/test/folder/");
    expect(summary.filesRead).toBe(12);
    expect(summary.outputFile).toBe("merged_output.txt");
    expect(summary.saveLocation).toBe("/test/folder/output/");
    expect(summary.duration).toBe("0.8s");
  });

  // ── 16. getDefaultStatuses provides placeholders ───────────────────────────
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
});