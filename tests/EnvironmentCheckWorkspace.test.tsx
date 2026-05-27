/**
 * EnvironmentCheckWorkspace.test.tsx — Tests for Environment Check v0 → v1
 *
 * Verifies:
 * 1. All-tools-installed → compact success, no install guidance
 * 2. Missing tools → guidance cards with China-friendly options
 * 3. No auto-install / no repair buttons
 * 4. Renderer zero execution authority
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { EnvironmentCheckWorkspace } from "../renderer/components/skills/EnvironmentCheckWorkspace";
import type { HubSkillDefinition } from "../shared/skills/types";

// ── Test skill definition ──────────────────────────────────────────────────

const mockSkill: HubSkillDefinition = {
  id: "environment_check",
  name: "Environment Check v0",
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

beforeEach(() => {
  vi.clearAllMocks();
  (window as any).workspace = {
    skills: {
      environmentCheck: mockEnvironmentCheck,
    },
  };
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

// ── Tests ──────────────────────────────────────────────────────────────────

describe("EnvironmentCheckWorkspace — guidance card behavior", () => {
  // ── 1. All installed → compact success, no guidance ────────────────────

  it("shows no guidance header when all tools installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.queryByText("缺失工具安装指引")).toBeNull();
  });

  it("shows no 'Woden 不会自动安装工具' note when all installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.queryByText(/Woden 不会自动安装工具/)).toBeNull();
  });

  it("keeps compact success view when all tools installed", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Summary shows installed count
    expect(screen.getByText(/4\/4/)).toBeTruthy();
    // All four tools reported as installed
    const installedBadges = screen.getAllByText("已安装");
    expect(installedBadges.length).toBe(4);
  });

  // ── 2. Missing Python → Python guidance card shown ────────────────────

  it("shows guidance section header when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText("缺失工具安装指引")).toBeTruthy();
  });

  it("shows Python guidance card with purpose when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/运行 Python 脚本类 Skill/)).toBeTruthy();
  });

  it("shows Python official download URL in guidance card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText("https://www.python.org/downloads/")).toBeTruthy();
  });

  it("shows Python China-friendly guidance in card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/清华\/阿里/)).toBeTruthy();
    // "Add Python to PATH" appears in both recommended install and China-friendly sections
    const pathMatches = screen.getAllByText(/Add Python to PATH/);
    expect(pathMatches.length).toBeGreaterThanOrEqual(1);
  });

  it("shows post-install steps for Python", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/重启 Woden/)).toBeTruthy();
    expect(screen.getByText(/点击「重新检查」/)).toBeTruthy();
  });

  // ── 3. Missing FFmpeg → FFmpeg guidance card shown ────────────────────

  it("shows guidance section header when FFmpeg is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText("缺失工具安装指引")).toBeTruthy();
  });

  it("shows FFmpeg guidance card with purpose when FFmpeg is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/音视频处理类 Skill/)).toBeTruthy();
  });

  it("shows FFmpeg official download URL in guidance card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText("https://ffmpeg.org/download.html")).toBeTruthy();
  });

  it("shows FFmpeg China-friendly guidance in card", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingFFmpegResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/国内镜像/)).toBeTruthy();
    expect(screen.getByText(/FFmpeg 整合包/)).toBeTruthy();
  });

  // ── 4. Guidance includes China-friendly option in general ──────────────

  it("includes China-friendly info in Python guidance", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/国内可用方案/)).toBeTruthy();
  });

  // ── 5. "Woden 不会自动安装工具" note is shown when tools missing ────────

  it("shows 'Woden 不会自动安装工具' note when Python is missing", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText(/Woden 不会自动安装工具/)).toBeTruthy();
  });

  // ── 6. No install command / auto repair behavior ──────────────────────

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
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Guidance text should not contain shell commands
    const guidanceSection = screen.getByText("缺失工具安装指引").closest("div");
    expect(guidanceSection?.textContent).not.toContain("pip install");
    expect(guidanceSection?.textContent).not.toContain("npm install");
    expect(guidanceSection?.textContent).not.toContain("apt-get");
    expect(guidanceSection?.textContent).not.toContain("choco");
    expect(guidanceSection?.textContent).not.toContain("scoop");
    expect(guidanceSection?.textContent).not.toContain("brew");
  });

  // ── 7. Renderer remains zero execution authority ──────────────────────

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

  // ── 8. Guidance uses plain text URLs (no openExternal from renderer) ──

  it("renders URLs as plain copyable text, not anchor tags", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockMissingPythonResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // URL should be plain text, not a link element
    const pythonUrl = screen.getByText("https://www.python.org/downloads/");
    expect(pythonUrl.tagName).not.toBe("A");
    expect(pythonUrl.className).toContain("select-all");
  });

  // ── 9. Basic workspace functionality still works ──────────────────────

  it("calls environmentCheck IPC on button click", async () => {
    mockEnvironmentCheck.mockResolvedValue(mockAllInstalledResult);

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(mockEnvironmentCheck).toHaveBeenCalledTimes(1);
  });

  it("shows loading state while checking", async () => {
    mockEnvironmentCheck.mockImplementation(() => new Promise(() => {}));

    renderWorkspace();
    const btn = screen.getByText("开始检查");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(screen.getByText("检查中…")).toBeTruthy();
  });

  it("shows tool name in identity strip", () => {
    renderWorkspace();
    expect(screen.getByText("Environment Check v0")).toBeTruthy();
  });
});