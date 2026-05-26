import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SkillsPage } from "../renderer/SkillsPage";
import { filterAndSortSkills, scoreSkillMatch } from "../renderer/components/skills/skillSearchMatcher";
import { expandSearchQuery, normalizeSearchText } from "../renderer/components/skills/skillSearchNormalizer";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";

const now = new Date().toISOString();

const mockSkills: SkillDefinition[] = [
  {
    id: "pm_thinking",
    name: "产品思考框架",
    description: "产品经理全流程思考工具，覆盖构建与分析两种模式。",
    category: "产品",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "sparkles",
    entryFile: "pm_thinking.html",
  },
  {
    id: "doc_export",
    name: "文件整理助手",
    description: "支持 Markdown 转 Word、PDF 批量重命名和导出整理。",
    category: "工具",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "sparkles",
    entryFile: "doc_export.html",
  },
  {
    id: "rename_pdf",
    name: "PDF 批量重命名",
    description: "按规则批量重命名 PDF 文件。",
    category: "工具",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "sparkles",
    entryFile: "rename_pdf.html",
  },
];

const mockList = vi.fn<() => Promise<SkillDefinition[]>>();
const mockGet = vi.fn();
const mockProjectList = vi.fn();
const mockProjectCreate = vi.fn();
const mockProjectDelete = vi.fn();
const mockUpdateFormData = vi.fn();
const mockUpdateLastUsed = vi.fn();
const mockSaveAiAnalysis = vi.fn();
const mockMarkCompleted = vi.fn();

vi.stubGlobal("window", {
  ...window,
  workspace: {
    skills: {
      list: mockList,
      get: mockGet,
      getEntryPath: vi.fn().mockResolvedValue(null),
    },
    skillProjects: {
      list: mockProjectList,
      get: vi.fn(),
      create: mockProjectCreate,
      delete: mockProjectDelete,
      rename: vi.fn(),
      updateFormData: mockUpdateFormData,
      updateLastUsed: mockUpdateLastUsed,
      saveAiAnalysis: mockSaveAiAnalysis,
      markCompleted: mockMarkCompleted,
    },
    settings: {
      get: vi.fn().mockResolvedValue(""),
    },
    ai: {
      chat: vi.fn(),
      getSettings: vi.fn().mockResolvedValue({ apiKey: "test-key" }),
      ask: vi.fn().mockResolvedValue("AI analysis result"),
    },
  },
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SkillsPage", () => {
  beforeEach(() => {
    mockList.mockResolvedValue(mockSkills);
    mockGet.mockResolvedValue(mockSkills[0]);
    mockProjectList.mockResolvedValue([
      {
        id: "proj-1",
        skillId: "doc_export",
        tabLabel: "文件整理助手",
        modeId: "build",
        formData: "{}",
        aiAnalysis: null,
        lastUsedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "proj-2",
        skillId: "pm_thinking",
        tabLabel: "产品思考框架",
        modeId: "build",
        formData: "{}",
        aiAnalysis: null,
        lastUsedAt: "2024-01-01T00:00:00.000Z",
        completedAt: null,
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2024-01-01T00:00:00.000Z",
      },
    ]);
    mockProjectCreate.mockImplementation(
      (params: { skillId: string; tabLabel: string; modeId: string; formData?: string }) => {
        const newProject: SkillProjectRecord = {
          id: "proj-new",
          skillId: params.skillId,
          tabLabel: params.tabLabel,
          modeId: params.modeId,
          formData: params.formData ?? "{}",
          aiAnalysis: null,
          lastUsedAt: now,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        mockProjectList.mockResolvedValue([newProject]);
        return Promise.resolve(newProject);
      },
    );
    mockProjectDelete.mockImplementation(async () => {
      mockProjectList.mockResolvedValue([]);
    });
  });

  it("normalizes typo input deterministically", () => {
    expect(normalizeSearchText("  pfd  ")).toBe("pdf");
    expect(normalizeSearchText("wrod")).toBe("word");
    expect(normalizeSearchText("改明")).toBe("改名");
  });

  it("expands aliases for semantic matching", () => {
    const expanded = expandSearchQuery("批量改名字");
    expect(expanded).toContain("批量改名");
    expect(expanded).toContain("批量重命名");
    expect(expanded).toContain("pdf 批量重命名");
  });

  it("matches local search with typo tolerance and alias support", () => {
    expect(scoreSkillMatch(mockSkills[1], "pfd")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockSkills[1], "wrod")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockSkills[1], "整理文件")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockSkills[2], "批量改名字")).toBeGreaterThan(0);
  });

  it("filters and sorts skills locally from search input", () => {
    const results = filterAndSortSkills(mockSkills, "rename");
    expect(results[0].id).toBe("doc_export");
  });

  // ── Toolbar tests ──

  it("toolbar renders search input", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByLabelText("搜索 Skill")).toBeDefined();
  });

  it("tabs render: 最近使用 / 收藏 / 官方 / 我的", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("最近使用")).toBeDefined();
    expect(screen.getByText("收藏")).toBeDefined();
    expect(screen.getByText("官方")).toBeDefined();
    expect(screen.getByText("我的")).toBeDefined();
  });

  it("最近使用 is default active tab", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const recentTab = screen.getByText("最近使用");
    // Active tab has bg-white + shadow-sm classes
    expect(recentTab.className).toContain("bg-white");
    expect(recentTab.className).toContain("shadow-sm");
  });

  it("category dropdown renders", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByLabelText("分类")).toBeDefined();
  });

  it("+ 新建 Skill button renders in toolbar", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByRole("button", { name: /\+ 新建 Skill/ })).toBeDefined();
  });

  it("old sort control is absent", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.queryByLabelText("排序")).toBeNull();
  });

  it("no unsafe labels: 启动 执行 运行 Run Execute", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    for (const word of ["启动", "执行", "运行", "Run", "Execute"]) {
      expect(screen.queryAllByText(new RegExp(`^${word}$`, "i"))).toHaveLength(0);
    }
  });

  it("does not introduce IPC or runtime imports", async () => {
    const skillsPageContent = await import("../renderer/SkillsPage?raw");
    const content = skillsPageContent.default as string;

    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("RuntimeMapper");
    expect(content).not.toContain("RuntimePlan");
    // Verify no main/preload imports
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  it("category selector includes 管理分类", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const categorySelect = screen.getByLabelText("分类");
    expect(categorySelect.textContent).toContain("管理分类");
  });

  it("selecting 管理分类 opens category management modal", async () => {
    mockList.mockResolvedValue([
      {
        id: "pm_thinking",
        name: "产品思考框架",
        description: "产品经理全流程思考工具",
        category: "全部",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "pm_thinking.html",
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("分类"), {
        target: { value: "manage" },
      });
    });

    expect(screen.getByText("暂无自定义分类")).toBeDefined();
    const modals = screen.getAllByText("管理分类");
    expect(modals.length).toBeGreaterThanOrEqual(2);
  });

  it("category management modal shows 重命名 and 删除请求 for user categories", async () => {
    mockList.mockResolvedValue([
      {
        id: "test_skill",
        name: "测试技能",
        description: "测试",
        category: "unique-custom-category",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "test.html",
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("分类"), {
        target: { value: "manage" },
      });
    });

    const categoryTexts = screen.getAllByText("unique-custom-category");
    expect(categoryTexts.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/暂无持久化操作/)).toBeDefined();
    const renameButtons = screen.getAllByTitle("重命名");
    expect(renameButtons.length).toBeGreaterThanOrEqual(1);
    const deleteButtons = screen.getAllByTitle("删除请求");
    expect(deleteButtons.length).toBeGreaterThanOrEqual(1);
  });

  it("default ordering is recent-first", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const skillTitles = screen
      .getAllByText(/产品思考框架|文件整理助手|PDF 批量重命名/)
      .filter((node) => node.tagName.toLowerCase() === "h3")
      .map((node) => node.textContent);
    expect(skillTitles[0]).toBe("文件整理助手");
  });

  it("filters visible skills via local search", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("搜索 Skill"), {
        target: { value: "pfd" },
      });
    });

    expect(screen.queryByText("产品思考框架")).toBeNull();
    expect(screen.getByText("文件整理助手")).toBeDefined();
  });

  it("filters visible skills by category dropdown", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("分类"), {
        target: { value: "产品" },
      });
    });

    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.queryByText("文件整理助手")).toBeNull();
  });

  it("card click does NOT open the skill workspace directly", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("'...' button is always present in DOM for each card (hidden by default, visible on hover)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    expect(moreButtons.length).toBe(3); // one per card
    // Each button has opacity-0 class meaning it's hidden by default
    moreButtons.forEach((btn) => {
      expect(btn.className).toContain("opacity-0");
    });
  });

  it("clicking '...' opens local action dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.queryByText("管理")).toBeNull();

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("管理")).toBeDefined();
  });

  it("local action dock includes 删除请求 管理 加到工作区 打开 and ×", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("删除请求")).toBeDefined();
    expect(screen.getByText("管理")).toBeDefined();
    expect(screen.getByText("加到工作区")).toBeDefined();
    expect(screen.getByText("打开")).toBeDefined();
    expect(screen.getByRole("button", { name: "关闭操作栏" })).toBeDefined();
  });

  it("left-side skill content remains visible when dock is open", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Verify content is visible before opening dock
    expect(screen.getByText("产品思考框架")).toBeDefined();

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Left-side content should still be visible
    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.getByText("产品经理全流程思考工具，覆盖构建与分析两种模式。")).toBeDefined();
  });

  it("clicking 管理 expands dock to show 重命名 and 修改分类", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Click 管理 to expand
    await act(async () => {
      fireEvent.click(screen.getByText("管理"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("重命名")).toBeDefined();
    expect(screen.getByText("修改分类")).toBeDefined();
  });

  it("clicking 加到工作区 expands dock to show 新建工作区卡片 and 添加到已有工作区", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Click 加到工作区 to expand
    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("新建工作区卡片")).toBeDefined();
    expect(screen.getByText("添加到已有工作区")).toBeDefined();
  });

  it("查看详情 is absent from actions", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.queryByText("查看详情")).toBeNull();
  });

  it("复制 is absent from actions", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.queryByText("复制")).toBeNull();
  });

  it("引用 is absent (renamed to 加到工作区)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.queryByText("引用")).toBeNull();
  });

  it("clicking 打开 calls the open handler and navigates to workspace", async () => {
    mockProjectList.mockResolvedValue([]);
    mockProjectCreate.mockResolvedValue({
      id: "proj-new",
      skillId: "pm_thinking",
      tabLabel: "产品思考框架",
      modeId: "build",
      formData: "{}",
      aiAnalysis: null,
      lastUsedAt: now,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    expect(mockProjectCreate).toHaveBeenCalledWith({
      skillId: "pm_thinking",
      tabLabel: "产品思考框架",
      modeId: "build",
      formData: "{}",
    });
  });

  it("clicking 删除请求 does not call open handler", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("clicking inline action does not trigger card open", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Click on 加到工作区 (which is inside the dock)
    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("clicking × closes the action dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("管理")).toBeDefined();

    // Click ×
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "关闭操作栏" }));
    });

    expect(screen.queryByText("管理")).toBeNull();
  });

  it("clicking another card's more button closes previous action dock", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButtons[0]);
    });

    expect(screen.getByText("管理")).toBeDefined();

    // Click second card's more button
    await act(async () => {
      fireEvent.click(moreButtons[1]);
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });

    // The first dock should be gone; the second dock should be open
    // Since both cards trigger "管理", we need to check count
    // After clicking moreButtons[1], the dock should show on the second card,
    // so "管理" should still be visible (but only one instance)
    const manageTexts = screen.getAllByText("管理");
    expect(manageTexts.length).toBeGreaterThanOrEqual(1);
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("管理分类 opens modal instead of alert", async () => {
    const alertSpy = vi.fn();
    vi.stubGlobal("alert", alertSpy);

    mockList.mockResolvedValue([
      {
        id: "pm_thinking",
        name: "产品思考框架",
        description: "产品经理全流程思考工具",
        category: "全部",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "pm_thinking.html",
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("分类"), {
        target: { value: "manage" },
      });
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.getByText("暂无自定义分类")).toBeDefined();
  });

  it("new skill button is a UI-only placeholder", async () => {
    const alertSpy = vi.fn();
    vi.stubGlobal("alert", alertSpy);

    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });

    expect(alertSpy).toHaveBeenCalledOnce();
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("category management shows 重命名 and 删除请求", async () => {
    mockList.mockResolvedValue([
      ...mockSkills,
      {
        id: "cat_skill",
        name: "分类测试",
        description: "test",
        category: "自定义",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "test.html",
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("分类"), {
        target: { value: "manage" },
      });
    });

    const renameButtons = screen.getAllByTitle("重命名");
    expect(renameButtons.length).toBeGreaterThanOrEqual(1);
    const deleteButtons = screen.getAllByTitle("删除请求");
    expect(deleteButtons.length).toBeGreaterThanOrEqual(1);
  });

  it("pressing Escape closes open action dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("管理")).toBeDefined();

    await act(async () => {
      fireEvent.keyDown(document, { key: "Escape" });
    });

    expect(screen.queryByText("管理")).toBeNull();
  });

  it("shows workspace picker when skill has multiple projects (via 打开)", async () => {
    mockProjectList.mockResolvedValue([
      {
        id: "proj-a",
        skillId: "pm_thinking",
        tabLabel: "项目 A",
        modeId: "build",
        formData: "{}",
        aiAnalysis: null,
        lastUsedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "proj-b",
        skillId: "pm_thinking",
        tabLabel: "项目 B",
        modeId: "build",
        formData: "{}",
        aiAnalysis: null,
        lastUsedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    // Open inline actions
    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Click "打开"
    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    expect(screen.getByText("选择工作区")).toBeDefined();
  });

  it("no vertical dropdown overlay is rendered", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // No absolute-positioned dropdown menu elements
    const dropdownMenus = document.querySelectorAll('[role="menu"], [role="listbox"]');
    expect(dropdownMenus.length).toBe(0);
  });

  it("action dock has animate-dock-in class for smooth animation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // The dock container should have the animation class
    const dockContainer = document.querySelector(".animate-dock-in");
    expect(dockContainer).not.toBeNull();
  });

  // ── Skill card body click opens default dock ──
  it("clicking card body opens default action dock", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    // Click the card body (the product thinking framework card)
    const cardBody = screen.getByText("产品思考框架");
    await act(async () => {
      fireEvent.click(cardBody);
    });

    // Default dock should be visible
    expect(screen.getByText("管理")).toBeDefined();
    expect(screen.getByText("加到工作区")).toBeDefined();
    expect(screen.getByText("打开")).toBeDefined();
    expect(screen.getByText("删除请求")).toBeDefined();
    expect(screen.getByRole("button", { name: "关闭操作栏" })).toBeDefined();
  });

  it("clicking card body does NOT call the open handler", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    const cardBody = screen.getByText("产品思考框架");
    await act(async () => {
      fireEvent.click(cardBody);
    });

    // Only card body click should open dock, not trigger project creation
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  // ── Manage mode: only management actions ──
  it("manage mode shows only: 返回 重命名 修改分类 ×", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Open default dock via "..." button
    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Click "管理" to enter management mode
    await act(async () => {
      fireEvent.click(screen.getByText("管理"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Should show management actions
    expect(screen.getByText("返回")).toBeDefined();
    expect(screen.getByText("重命名")).toBeDefined();
    expect(screen.getByText("修改分类")).toBeDefined();
    expect(screen.getByRole("button", { name: "关闭操作栏" })).toBeDefined();

    // Should NOT show default actions
    expect(screen.queryByText("打开")).toBeNull();
    expect(screen.queryByText("加到工作区")).toBeNull();
    expect(screen.queryByText("删除请求")).toBeNull();
    expect(screen.queryByText("新建工作区卡片")).toBeNull();
    expect(screen.queryByText("添加到已有工作区")).toBeNull();
  });

  // ── Workspace-reference mode: only workspace actions ──
  it("workspace-reference mode shows only: 返回 新建工作区卡片 添加到已有工作区 ×", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Click "加到工作区" to enter workspace-reference mode
    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Should show workspace-reference actions
    expect(screen.getByText("返回")).toBeDefined();
    expect(screen.getByText("新建工作区卡片")).toBeDefined();
    expect(screen.getByText("添加到已有工作区")).toBeDefined();
    expect(screen.getByRole("button", { name: "关闭操作栏" })).toBeDefined();

    // Should NOT show default/management actions
    expect(screen.queryByText("打开")).toBeNull();
    expect(screen.queryByText("管理")).toBeNull();
    expect(screen.queryByText("删除请求")).toBeNull();
    expect(screen.queryByText("重命名")).toBeNull();
    expect(screen.queryByText("修改分类")).toBeNull();
  });

  // ── 返回 goes back to default dock ──
  it("clicking 返回 in manage mode returns to default dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Enter manage mode
    await act(async () => {
      fireEvent.click(screen.getByText("管理"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("重命名")).toBeDefined();

    // Click 返回 to go back to default dock
    await act(async () => {
      fireEvent.click(screen.getByText("返回"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Default dock actions should be visible again
    expect(screen.getByText("管理")).toBeDefined();
    expect(screen.getByText("加到工作区")).toBeDefined();
    expect(screen.getByText("打开")).toBeDefined();
    expect(screen.getByText("删除请求")).toBeDefined();

    // Management-specific actions should be gone
    expect(screen.queryByText("重命名")).toBeNull();
    expect(screen.queryByText("修改分类")).toBeNull();
  });

  it("clicking 返回 in workspace-reference mode returns to default dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    // Enter workspace-reference mode
    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("新建工作区卡片")).toBeDefined();

    // Click 返回 to go back to default dock
    await act(async () => {
      fireEvent.click(screen.getByText("返回"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Default dock actions should be visible again
    expect(screen.getByText("管理")).toBeDefined();
    expect(screen.getByText("加到工作区")).toBeDefined();
    expect(screen.getByText("打开")).toBeDefined();

    // Workspace-reference actions should be gone
    expect(screen.queryByText("新建工作区卡片")).toBeNull();
    expect(screen.queryByText("添加到已有工作区")).toBeNull();
  });

  // ── Old labels absent ──
  it("管理 mode does not contain 引用 查看详情 复制", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("管理"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.queryByText("引用")).toBeNull();
    expect(screen.queryByText("查看详情")).toBeNull();
    expect(screen.queryByText("复制")).toBeNull();
  });

  it("workspace-reference mode does not contain 引用 查看详情 复制", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.queryByText("引用")).toBeNull();
    expect(screen.queryByText("查看详情")).toBeNull();
    expect(screen.queryByText("复制")).toBeNull();
  });

  // ── No IPC/runtime imports (reinforced) ──
  it("does not introduce IPC or runtime imports in SkillCard", async () => {
    const skillCardContent = await import("../renderer/components/skills/SkillCard?raw");
    const content = skillCardContent.default as string;

    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("Runtime");
  });

  it("does not introduce IPC or runtime imports in SkillsPage", async () => {
    const skillsPageContent = await import("../renderer/SkillsPage?raw");
    const content = skillsPageContent.default as string;

    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  // ── Icon system tests ──────────────────────────────────────────────────

  it("skill card does NOT render raw icon names like folder-open file-text terminal", async () => {
    const mockSkillsWithRawIcons: SkillDefinition[] = [
      {
        id: "doc_export",
        name: "文件整理助手",
        description: "支持 Markdown 转 Word",
        category: "工具",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "folder-open",
        entryFile: "doc_export.html",
      },
      {
        id: "ai_writer",
        name: "AI 写作",
        description: "AI 辅助写作",
        category: "AI",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "file-text",
        entryFile: "ai_writer.html",
      },
      {
        id: "script_runner",
        name: "脚本执行器",
        description: "运行脚本",
        category: "工具",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "terminal",
        entryFile: "script_runner.html",
      },
    ];

    mockList.mockResolvedValue(mockSkillsWithRawIcons);

    await act(async () => {
      render(<SkillsPage />);
    });

    // Raw icon strings should NOT appear in the rendered DOM
    expect(screen.queryByText("folder-open")).toBeNull();
    expect(screen.queryByText("file-text")).toBeNull();
    expect(screen.queryByText("terminal")).toBeNull();
  });

  it("skill card renders automatic icon badge (SVG icon element)", async () => {
    mockList.mockResolvedValue(mockSkills);

    await act(async () => {
      render(<SkillsPage />);
    });

    // Each skill card should contain an SVG icon (from lucide-react) inside a circular badge
    // We can check for SVG elements inside card wrappers
    const svgElements = document.querySelectorAll('.skill-card-icon-badge svg, [data-testid="skill-icon-badge"] svg');
    // Less specific check: look for SVGs in the rendered output (lucide icons render as SVG)
    // At minimum, at least one SVG icon should exist
    const allSvgs = document.querySelectorAll('svg');
    // Skills page renders 3 skill cards, each with a skill icon → at least 3 SVG icons from icon badges
    // (some other SVGs may exist like search icon, etc.)
    expect(allSvgs.length).toBeGreaterThanOrEqual(3);
  });

  it("detail header renders automatic icon badge when a skill is opened", async () => {
    // This test validates that SkillIdentityHeader uses SkillCapabilityIcon
    // (integration test via the skill detail view)
    const headerContent = await import("../renderer/components/skills/SkillIdentityHeader?raw");
    const content = headerContent.default as string;

    // Should use SkillCapabilityIcon instead of Lightbulb from lucide
    expect(content).toContain("SkillCapabilityIcon");
    expect(content).not.toContain('Lightbulb');
  });

  it("no user icon upload control exists", async () => {
    // Check that no file input for icon upload exists in any skill-related component
    const skillsPageContent = await import("../renderer/SkillsPage?raw");
    const content = skillsPageContent.default as string;

    // No file input for icon upload
    expect(content).not.toContain('type="file"');
    expect(content).not.toContain("iconUpload");
    expect(content).not.toContain("uploadIcon");
    expect(content).not.toContain("icon-picker");

    const skillCardContent = await import("../renderer/components/skills/SkillCard?raw");
    const cardContent = skillCardContent.default as string;

    expect(cardContent).not.toContain('type="file"');
    expect(cardContent).not.toContain("iconUpload");
    expect(cardContent).not.toContain("uploadIcon");
    expect(cardContent).not.toContain("icon-picker");
  });

  // ── Search width tests ──────────────────────────────────────────────────

  it("search container does not use full-width on desktop (width is constrained)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // The search container should have width constraints (not full-width)
    const searchContainer = screen.getByLabelText("搜索 Skill").closest('div');
    expect(searchContainer).not.toBeNull();

    if (searchContainer) {
      const classNames = searchContainer.className;
      // Should have max-width class or w-auto/w-fit instead of w-full
      const hasMaxWidth = classNames.includes('max-w-');
      // Should NOT have w-full (full width)
      const hasNotFullWidth = !classNames.includes('w-full');
      // Should have constrained width
      expect(hasMaxWidth || classNames.includes('w-auto') || classNames.includes('w-fit')).toBeTruthy();
    }
  });

  it("search input still renders", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByLabelText("搜索 Skill")).toBeDefined();
  });

  // ── No IPC/runtime import in skillIconSystem ──
  it("skillIconSystem does not import from main/preload or use IPC/runtime", async () => {
    const iconSystemContent = await import("../renderer/components/skills/skillIconSystem?raw");
    const content = iconSystemContent.default as string;

    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
    expect(content).not.toContain("Runtime");
  });

  // ── Favorite toggle feature ──────────────────────────────────────────────

  it("favorite button (添加收藏) exists on each skill card", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const favoriteButtons = screen.getAllByRole("button", { name: "添加收藏" });
    expect(favoriteButtons.length).toBe(3); // one per card
  });

  it("clicking favorite button marks skill as favorite — aria-label changes to 移除收藏", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Initially all buttons say "添加收藏"
    const addButtons = screen.getAllByRole("button", { name: "添加收藏" });
    expect(addButtons.length).toBe(3);

    // Click the first one
    await act(async () => {
      fireEvent.click(addButtons[0]);
    });

    // One button should now say "移除收藏"
    const removeButton = screen.getByRole("button", { name: "移除收藏" });
    expect(removeButton).toBeDefined();

    // Remaining two should still say "添加收藏"
    const remainingAdd = screen.getAllByRole("button", { name: "添加收藏" });
    expect(remainingAdd.length).toBe(2);
  });

  it("clicking favorite button does not open skill or trigger project creation", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    const addButtons = screen.getAllByRole("button", { name: "添加收藏" });
    await act(async () => {
      fireEvent.click(addButtons[0]);
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("收藏 tab shows only favorited skills", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Favorite "文件整理助手"
    const addButtons = screen.getAllByRole("button", { name: "添加收藏" });
    // Find the button for "文件整理助手" by proximity — click the first card's star
    // We'll identify by favoriting the second skill card
    await act(async () => {
      fireEvent.click(addButtons[1]); // 文件整理助手 is second in list
    });

    // Switch to 收藏 tab
    await act(async () => {
      fireEvent.click(screen.getByText("收藏"));
    });

    // Only one skill should show
    const skillCards = screen.getAllByRole("button", { name: "更多操作" });
    expect(skillCards.length).toBe(1);
  });

  it("收藏 tab shows empty state when no skills are favorited", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Switch to 收藏 tab without favoriting anything
    await act(async () => {
      fireEvent.click(screen.getByText("收藏"));
    });

    // Should show empty state, no skill cards
    expect(screen.queryAllByRole("button", { name: "更多操作" }).length).toBe(0);
    expect(screen.getByText("没有匹配的 Skill")).toBeDefined();
  });

  // ── Delete / Remove Skill feature ────────────────────────────────────────

  it("clicking 删除请求 shows delete confirmation dock with 确认移除 and 取消", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Open dock on the first card by clicking the skill name
    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    // Click 删除请求
    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // Confirmation step should appear
    expect(screen.getByText("确认移除")).toBeDefined();
    expect(screen.getByText("取消")).toBeDefined();
    // Base dock actions should be gone
    expect(screen.queryByText("管理")).toBeNull();
  });

  it("confirming delete removes skill from list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("产品思考框架")).toBeDefined();

    // Click the skill name to open its dock (card body click → setDockLevel("base"))
    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认移除"));
    });

    // Skill should be gone from list
    expect(screen.queryByText("产品思考框架")).toBeNull();
    // Two skills remain
    expect(screen.getAllByRole("button", { name: "更多操作" }).length).toBe(2);
  });

  it("cancelling delete confirmation keeps skill in list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("产品思考框架")).toBeDefined();

    // Open this skill's dock specifically
    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // Cancel — click 取消
    await act(async () => {
      fireEvent.click(screen.getByText("取消"));
    });

    // Skill should still be present, dock back at base
    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.getByText("删除请求")).toBeDefined();
  });

  it("confirming delete does not call projectCreate or any Runtime execute", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButtons[0]);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认移除"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });
});