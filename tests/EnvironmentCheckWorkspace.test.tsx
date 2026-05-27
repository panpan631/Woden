/**
 * EnvironmentCheckWorkspace.test.tsx — Tests for Environment Check v0 → v3
 *
 * Verifies:
 * 1. All-tools-installed → compact success, no install guidance
 * 2. Missing tools → guidance cards with China-friendly options
 * 3. 4-step install instructions
 * 4. Safety reminder shown
 * 5. No auto-install / no repair buttons
 * 6. Renderer zero execution authority
 * 7. Action buttons per missing tool card
 * 8. "我已安装，重新检查" reruns environment check
 * 9. Official/china actions
 * 10. Status message after action
 * 11. Confirmation dialog appears before download
 * 12. Download progress shown during download
 * 13. Download completion UX with file info
 * 14. No auto-install command exists
 * 15. Renderer has zero execution authority
 * 16. Missing tool still supports recheck
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { EnvironmentCheckWorkspace } from "../renderer/components/skills/EnvironmentCheckWorkspace";
import type { HubSkillDefinition } from "../shared/skills/types";

// ── Test skill definition ──────────────────────────────────────────────────

const mockSkill: HubSkillDefinition = {
  id: "environment_check",
  name: "环境检测 v0",
  description: "检查系统中已安装的开发工具",
  category: "runtime_tools",
  version: "1.0.0",
  kind: "built-in",
  icon: "monitor",
  inputSchema: {
    fields: [
      { id: "tools", label: "选择要检查的工具", type: "select", required: false, options: ["全部工具", "Python", "Node.js", "Git", "FFmpeg"] },
    ],
  },
  outputSchema: { format: "markdown", sections: ["summary", "details"] },
};

// ── Mock window.workspace ──────────────────────────────────────────────────

const mockEnvironmentCheck = vi.fn();
const mockOpenDownloadPage = vi.fn();
const mockDownloadTool = vi.fn();
const mockOnDownloadEvent = vi.fn();
const mockGetDownloadDir = vi.fn();
const mockShowItemInFolder = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  (window as any).workspace = {
    skills: {
      environmentCheck: mockEnvironmentCheck,
      openDownloadPage: mockOpenDownloadPage,
      downloadTool: mockDownloadTool,
      onDownloadEvent: mockOnDownloadEvent,
      getDownloadDir: mockGetDownloadDir,
    },
    showItemInFolder: mockShowItemInFolder,
  };

  // Mock navigator.clipboard.writeText
  Object.assign(navigator, {
    clipboard: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  });

  // Default mock implementations
  mockOnDownloadEvent.mockReturnValue(vi.fn()); // returns cleanup function
  mockGetDownloadDir.mockResolvedValue("C:\\Users\\TestUser\\Downloads\\Woden");
});

afterEach(() => {
  cleanup();
});

// ── Helper: render workspace ───────────────────────────────────────────────

function renderWorkspace() {
  const onBack = vi.fn();
  const result = render(<EnvironmentCheckWorkspace skill={mockSkill} onBack={onBack} />);
  return { onBack, ...result };
}

// ── Mock test data ─────────────────────────────────────────────────────────

const mockAllInstalledResult = {
  items: [
    { tool: "Python", command: "python", status: "installed" as const, version: "3.11.0" },
    { tool: "Node.js", command: "node", status: "installed" as const, version: "20.11.0" },
    { tool: "Git", command: "git", status: "installed" as const, version: "2.43.0" },
    { tool: "FFmpeg", command: "ffmpeg", status: "installed" as const, version: "6.0" },
  ],
  summary: "All tools installed",
  checkedAt: "2026-05-27T04:00:00.000Z",
};

const mockMissingPythonResult = {
  items: [
    { tool: "Python", command: "python", status: "missing" as const, note: "未安装" },
    { tool: "Node.js", command: "node", status: "installed" as const, version: "20.11.0" },
    { tool: "Git", command: "git", status: "installed" as const, version: "2.43.0" },
    { tool: "FFmpeg", command: "ffmpeg", status: "installed" as const, version: "6.0" },
  ],
  summary: "3/4 tools installed",
  checkedAt: "2026-05-27T04:00:00.000Z",
};

const mockMissingFFmpegResult = {
  items: [
    { tool: "Python", command: "python", status: "installed" as const, version: "3.11.0" },
    { tool: "Node.js", command: "node", status: "installed" as const, version: "20.11.0" },
    { tool: "Git", command: "git", status: "installed" as const, version: "2.43.0" },
    { tool: "FFmpeg", command: "ffmpeg", status: "missing" as const, note: "未安装" },
  ],
  summary: "3/4 tools installed",
  checkedAt: "2026-05-27T04:00:00.000Z",
};

// ── Helper: run environment check ─────────────────────────────────────────

async function runCheck() {
  const btn = screen.getByText("开始检查");
  await act(async () => {
    fireEvent.click(btn);
    await new Promise((r) => setTimeout(r, 10));
  });
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe("EnvironmentCheckWorkspace — guidance card behavior", () => {
  // ── 1. All installed → compact success, no guidance ────────────────────

  it("shows no guidance header when all tools installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);
    renderWorkspace();
    await runCheck();
    expect(screen.queryByText("缺失工具安装指引")).toBeNull();
  });

  it("shows no 'Woden 不会自动安装工具' note when all installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);
    renderWorkspace();
    await runCheck();
    expect(screen.queryByText(/Woden 不会自动安装工具/)).toBeNull();
  });

  it("shows no safety reminder when all tools installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);
    renderWorkspace();
    await runCheck();
    expect(screen.queryByText(/Woden 只负责检测和引导/)).toBeNull();
  });

  it("keeps compact success view when all tools installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/4\/4/)).toBeTruthy();
    const installedBadges = screen.getAllByText("已安装");
    expect(installedBadges.length).toBe(4);
  });

  // ── 2. Missing Python → Python guidance card shown ────────────────────

  it("shows guidance section header when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("缺失工具安装指引")).toBeTruthy();
  });

  it("shows 'Python 未安装' in card header when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(
      screen.getByText((_content, element) => {
        if (!element || element.tagName !== "P") return false;
        return element.textContent?.includes("Python") && element.textContent?.includes("未安装");
      })
    ).toBeTruthy();
  });

  it("shows Python guidance card with purpose when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/运行 Python 脚本类 Skill/)).toBeTruthy();
  });

  it("shows Python official download URL in guidance card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("https://www.python.org/downloads/")).toBeTruthy();
  });

  it("shows Python China-friendly guidance in card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/清华\/阿里/)).toBeTruthy();
  });

  it("shows 4-step install instructions for Python", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("打开下载页面")).toBeTruthy();
    expect(screen.getByText("按页面提示完成安装")).toBeTruthy();
    expect(screen.getByText("重启 Woden")).toBeTruthy();
    expect(screen.getByText("点击「重新检查」")).toBeTruthy();
  });

  // ── 3. Missing FFmpeg → FFmpeg guidance card shown ────────────────────

  it("shows guidance section header when FFmpeg is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("缺失工具安装指引")).toBeTruthy();
  });

  it("shows 'FFmpeg 未安装' in card header when FFmpeg is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(
      screen.getByText((_content, element) => {
        if (!element || element.tagName !== "P") return false;
        return element.textContent?.includes("FFmpeg") && element.textContent?.includes("未安装");
      })
    ).toBeTruthy();
  });

  it("shows FFmpeg guidance card with purpose when FFmpeg is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/音视频处理类 Skill/)).toBeTruthy();
  });

  it("shows FFmpeg official download URL in guidance card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("https://ffmpeg.org/download.html")).toBeTruthy();
  });

  it("shows FFmpeg China-friendly guidance in card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/国内镜像/)).toBeTruthy();
    expect(screen.getByText(/FFmpeg 整合包/)).toBeTruthy();
  });

  // ── 4. Guidance includes China-friendly option in general ──────────────

  it("includes '国内可用方案' label in Python guidance", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("国内可用方案：")).toBeTruthy();
  });

  // ── 5. "Woden 不会自动安装工具" note is shown when tools missing ────────

  it("shows 'Woden 不会自动安装工具' note when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/Woden 不会自动安装工具/)).toBeTruthy();
  });

  // ── 6. Safety reminder shown when tools missing ────────────────────────

  it("shows safety reminder when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText(/Woden 只负责检测和引导/)).toBeTruthy();
  });

  // ── 7. No install command / auto repair behavior ──────────────────────

  it("has no install/repair buttons", () => {
    renderWorkspace();
    expect(screen.queryByRole("button", { name: /安装/i })).toBeNull();
    expect(screen.queryByText(/修复/i)).toBeNull();
    expect(screen.queryByText(/pip/i)).toBeNull();
    expect(screen.queryByText(/npm i/i)).toBeNull();
  });

  it("does not show pip or npm install commands", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    const guidanceSection = screen.getByText("缺失工具安装指引").closest("div");
    expect(guidanceSection?.textContent).not.toContain("pip install");
    expect(guidanceSection?.textContent).not.toContain("npm install");
    expect(guidanceSection?.textContent).not.toContain("apt-get");
    expect(guidanceSection?.textContent).not.toContain("choco");
    expect(guidanceSection?.textContent).not.toContain("scoop");
    expect(guidanceSection?.textContent).not.toContain("brew");
  });

  // ── 8. Renderer remains zero execution authority ──────────────────────

  it("renderer only calls IPC bridge, not subprocess", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/EnvironmentCheckWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).toContain("window.workspace.skills.environmentCheck");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("child_process");
  });

  it("renderer does not import main process modules", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/EnvironmentCheckWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../../main/");
    expect(content).not.toContain("from '../../../main/");
    expect(content).not.toContain("node:fs");
    expect(content).not.toContain("node:path");
  });

  it("renderer does not use executeScript or exec", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/EnvironmentCheckWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("executeScript");
    expect(content).not.toContain("exec(");
  });

  // ── 9. Guidance uses plain text URLs (no openExternal from renderer) ──

  it("renders URLs as plain copyable text, not anchor tags", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();
    const pythonUrl = screen.getByText("https://www.python.org/downloads/");
    expect(pythonUrl.tagName).not.toBe("A");
    expect(pythonUrl.className).toContain("select-all");
  });

  // ── 10. Basic workspace functionality still works ─────────────────────

  it("calls environmentCheck IPC on button click", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);
    renderWorkspace();
    await runCheck();
    expect(mockEnvironmentCheck).toHaveBeenCalledTimes(1);
  });

  it("shows loading state while checking", async () => {
    mockEnvironmentCheck.mockImplementation(() => new Promise(() => {}));
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("检查中…")).toBeTruthy();
  });

  it("shows tool name in identity strip", () => {
    renderWorkspace();
    expect(screen.getByText("环境检测 v0")).toBeTruthy();
  });

  // ── 11. Action buttons ────────────────────────────────────────────────

  it("missing tool shows 3 action buttons — 打开官方下载页, 打开国内方案, 我已安装重新检查", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    // Python has downloadUrl that is a page (no file extension) → shows "打开官方下载页"
    const officialBtn = screen.getByText("打开官方下载页");
    const chinaBtn = screen.getByText("打开国内方案");
    const recheckBtn = screen.getByText("我已安装，重新检查");

    expect(officialBtn).toBeTruthy();
    expect(chinaBtn).toBeTruthy();
    expect(recheckBtn).toBeTruthy();
  });

  it("clicking '我已安装，重新检查' reruns environment check", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    // Initial check called once
    expect(mockEnvironmentCheck).toHaveBeenCalledTimes(1);

    // Click recheck
    const recheckBtn = screen.getByText("我已安装，重新检查");
    await act(async () => {
      fireEvent.click(recheckBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // environmentCheck called again
    expect(mockEnvironmentCheck).toHaveBeenCalledTimes(2);
  });

  it("clicking '打开官方下载页' for Python opens download page in browser", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    const officialBtn = screen.getByText("打开官方下载页");
    await act(async () => {
      fireEvent.click(officialBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Python has a page URL (downloadUrl = "https://www.python.org/downloads/") → opens in browser
    expect(mockOpenDownloadPage).toHaveBeenCalledWith("https://www.python.org/downloads/");
  });

  it("clicking '打开国内方案' copies China-friendly content to clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    const chinaBtn = screen.getByText("打开国内方案");
    await act(async () => {
      fireEvent.click(chinaBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should have copied the Python China-friendly content
    expect(writeText).toHaveBeenCalled();
  });

  it("shows status message after clipboard copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    const chinaBtn = screen.getByText("打开国内方案");
    await act(async () => {
      fireEvent.click(chinaBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText("已复制国内方案信息")).toBeTruthy();
  });

  it("no auto-repair or auto-install buttons exist in guidance cards", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    // These action texts should never appear
    expect(screen.queryByText("自动安装")).toBeNull();
    expect(screen.queryByText("一键修复")).toBeNull();

    // The action buttons should be guidance-only
    expect(screen.getByText("打开官方下载页")).toBeTruthy();
    expect(screen.getByText("打开国内方案")).toBeTruthy();
    expect(screen.getByText("我已安装，重新检查")).toBeTruthy();

    // Check no shell-related text exists
    expect(screen.queryByText(/winget/)).toBeNull();
    expect(screen.queryByText(/choco/)).toBeNull();
    expect(screen.queryByText(/scoop install/)).toBeNull();
    expect(screen.queryByText(/brew/)).toBeNull();
  });
});

// ── Download flow tests (v3 changes) ─────────────────────────────────────

describe("EnvironmentCheckWorkspace — download flow", () => {
  // ── 11. FFmpeg has direct download button ─────────────────────────────

  it("shows '下载安装文件' button for FFmpeg (has direct download URL)", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // FFmpeg downloadUrl is a direct link (.7z file) → shows "下载安装文件"
    // Both the install step <li> and the action <button> contain this text
    const downloadBtns = screen.getAllByText("下载安装文件");
    expect(downloadBtns.length).toBeGreaterThanOrEqual(1);
  });

  it("shows '打开官方下载页' button for Python (page URL, no file extension)", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    // Python downloadUrl is a page → shows "打开官方下载页"
    expect(screen.getByText("打开官方下载页")).toBeTruthy();
  });

  it("shows '打开国内方案' button for FFmpeg", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("打开国内方案")).toBeTruthy();
  });

  it("shows '我已安装，重新检查' button for FFmpeg", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();
    expect(screen.getByText("我已安装，重新检查")).toBeTruthy();
  });

  // ── 12. Confirm dialog appears before download ────────────────────────

  it("clicking '下载安装文件' shows confirmation dialog before download", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件"
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Confirmation dialog should appear
    expect(screen.getByText(/是否下载 FFmpeg 安装文件/)).toBeTruthy();
    expect(screen.getByText("确认下载")).toBeTruthy();
    expect(screen.getByText("取消")).toBeTruthy();
  });

  it("cancelling download from confirmation returns to idle state", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件" to show confirmation
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Click "取消" to cancel
    const cancelBtn = screen.getByText("取消");
    await act(async () => {
      fireEvent.click(cancelBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should be back to idle — "下载安装文件" button visible again
    const idleBtns = screen.getAllByText("下载安装文件");
    expect(idleBtns.length).toBeGreaterThanOrEqual(1);
    // Confirmation should be gone
    expect(screen.queryByText(/是否下载 FFmpeg 安装文件/)).toBeNull();
  });

  // ── 13. Download progress ────────────────────────────────────────────

  it("shows download progress after user confirms download", async () => {
    // Track progress state
    let resolveDownload: ((value: any) => void) | null = null;
    let capturedCallback: ((event: any) => void) | null = null;

    // Set up onDownloadEvent to capture callback before click
    mockOnDownloadEvent.mockImplementation((callback: any) => {
      capturedCallback = callback;
      return vi.fn(); // cleanup function
    });

    // Set up downloadTool to stay pending until we resolve it
    mockDownloadTool.mockImplementation(() => new Promise((resolve) => {
      resolveDownload = resolve;
    }));

    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件"
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Click "确认下载" to start download
    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Fire progress event while download is pending
    await act(async () => {
      if (capturedCallback) {
        capturedCallback({ toolName: "FFmpeg", type: "progress", progress: { percent: 50, bytes: 52428800, total: 104857600 } });
      }
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should show progress bar with percentage
    expect(screen.getByText("下载中…")).toBeTruthy();

    // Clean up: resolve the download
    await act(async () => {
      if (resolveDownload) {
        resolveDownload({ success: true, filePath: "C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z", fileName: "ffmpeg-release-essentials.7z" });
      }
      await new Promise((r) => setTimeout(r, 10));
    });
  });

  // ── 14. Download complete UX ─────────────────────────────────────────

  it("shows download complete card with file info after successful download", async () => {
    mockDownloadTool.mockResolvedValue({
      success: true,
      filePath: "C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z",
      fileName: "ffmpeg-release-essentials.7z",
    });

    mockOnDownloadEvent.mockReturnValue(vi.fn());

    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件"
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Click "确认下载"
    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Wait for download to complete
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Download complete card should be shown
    expect(screen.getByText("下载完成")).toBeTruthy();
    expect(screen.getByText(/下载完成，请手动安装/)).toBeTruthy();
    expect(screen.getByText("ffmpeg-release-essentials.7z")).toBeTruthy();
    expect(screen.getByText("C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z")).toBeTruthy();
    expect(screen.getByText("打开下载目录")).toBeTruthy();
  });

  it("shows '打开下载目录' button that reveals file in folder", async () => {
    mockDownloadTool.mockResolvedValue({
      success: true,
      filePath: "C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z",
      fileName: "ffmpeg-release-essentials.7z",
    });

    mockOnDownloadEvent.mockReturnValue(vi.fn());

    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件"
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Click "确认下载"
    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Wait for download to complete
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Click "打开下载目录"
    const openFolderBtn = screen.getByText("打开下载目录");
    await act(async () => {
      fireEvent.click(openFolderBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should have called showItemInFolder with the download path
    expect(mockShowItemInFolder).toHaveBeenCalledWith("C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z");
  });

  it("shows download error state when download fails", async () => {
    mockDownloadTool.mockRejectedValue(new Error("网络连接失败"));

    mockOnDownloadEvent.mockReturnValue(vi.fn());

    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件"
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Click "确认下载"
    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Wait for download to fail
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Error state should be shown
    expect(screen.getByText(/下载失败/)).toBeTruthy();
    expect(screen.getByText(/网络连接失败/)).toBeTruthy();
  });

  it("still shows '我已安装，重新检查' button after download complete", async () => {
    mockDownloadTool.mockResolvedValue({
      success: true,
      filePath: "C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z",
      fileName: "ffmpeg-release-essentials.7z",
    });

    mockOnDownloadEvent.mockReturnValue(vi.fn());

    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click "下载安装文件"
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Click "确认下载"
    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Wait for download to complete
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // "我已安装，重新检查" should still be visible
    expect(screen.getByText("我已安装，重新检查")).toBeTruthy();
  });

  // ── 15. Confirmation description mentions manual install ──────────────

  it("confirmation dialog mentions Woden will not auto-install", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/Woden 不会自动安装或修改系统设置/)).toBeTruthy();
  });

  // ── 16. Re-check still works after download complete ─────────────────

  it("re-check after download complete calls environmentCheck again", async () => {
    mockDownloadTool.mockResolvedValue({
      success: true,
      filePath: "C:\\Users\\TestUser\\Downloads\\Woden\\ffmpeg-release-essentials.7z",
      fileName: "ffmpeg-release-essentials.7z",
    });

    mockOnDownloadEvent.mockReturnValue(vi.fn());

    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    expect(mockEnvironmentCheck).toHaveBeenCalledTimes(1);

    // Start download flow
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Wait for download to complete
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Click "我已安装，重新检查"
    const recheckBtn = screen.getByText("我已安装，重新检查");
    await act(async () => {
      fireEvent.click(recheckBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // environmentCheck should have been called again
    expect(mockEnvironmentCheck).toHaveBeenCalledTimes(2);
  });

  // ── 17. FFmpeg step 1 says "下载安装文件" ─────────────────────────────

  it("FFmpeg install step 1 says '下载安装文件' (direct download)", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // FFmpeg has direct download URL → step 1 should be "下载安装文件"
    const stepItems = screen.getAllByText("下载安装文件");
    // Should be at least one from the install steps, plus the button
    expect(stepItems.length).toBeGreaterThanOrEqual(1);
  });

  it("Python install step 1 says '打开下载页面' (page URL)", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);
    renderWorkspace();
    await runCheck();

    // Python has page URL → step 1 should be "打开下载页面"
    expect(screen.getByText("打开下载页面")).toBeTruthy();
  });

  // ── 18. Download only triggered through IPC bridge (no direct file ops) ─

  it("download uses IPC bridge, not direct file operations in renderer", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/EnvironmentCheckWorkspace?raw"
    );
    const content = workspaceContent.default as string;

    // Should use IPC bridge for downloads
    expect(content).toContain("window.workspace.skills.downloadTool");
    expect(content).toContain("window.workspace.skills.openDownloadPage");

    // No direct file system access
    expect(content).not.toContain("fs.writeFileSync");
    expect(content).not.toContain("fs.createWriteStream");
    expect(content).not.toContain("node:fs");
  });

  // ── 19. No auto-install command exists anywhere ─────────────────────

  it("no auto-install commands in renderer code", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/EnvironmentCheckWorkspace?raw"
    );
    const content = workspaceContent.default as string;

    // No auto-install patterns
    expect(content).not.toContain("autoInstall");
    expect(content).not.toContain("auto_install");
    expect(content).not.toContain("shell.openPath");
    expect(content).not.toContain("execFile(");
    expect(content).not.toContain("child_process");
    expect(content).not.toContain("require('child_process')");
    expect(content).not.toContain("import { exec");
  });

  // ── 20. Download events use cleanup pattern ─────────────────────────

  it("subscribes to download events via onDownloadEvent bridge", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);
    renderWorkspace();
    await runCheck();

    // Click download button
    const downloadBtn = screen.getAllByRole("button", { name: /下载安装文件/ })[0];
    await act(async () => {
      fireEvent.click(downloadBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Confirm download
    const confirmBtn = screen.getByText("确认下载");
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should have called onDownloadEvent to register the listener
    expect(mockOnDownloadEvent).toHaveBeenCalledTimes(1);
  });
});