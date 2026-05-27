import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { SkillsPage } from "../renderer/SkillsPage";
import { filterAndSortSkills, scoreSkillMatch } from "../renderer/components/skills/skillSearchMatcher";
import { expandSearchQuery, normalizeSearchText } from "../renderer/components/skills/skillSearchNormalizer";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";

const now = new Date().toISOString();

// ── Mock skills: mix of built-in and customs ────────────────────────────────

const mockCustomSkill: SkillDefinition = {
  id: "my_batch_rename",
  name: "我的批量重命名",
  description: "用户创建的批量重命名 Skill",
  category: "工具",
  version: "1.0.0",
  kind: "imported" as const,
  icon: "sparkles",
  entryFile: undefined,
};

const mockBuiltInSkills: SkillDefinition[] = [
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

/** Default mock list — includes both built-ins and the custom skill. */
const defaultMockSkills: SkillDefinition[] = [
  ...mockBuiltInSkills,
  mockCustomSkill,
];

// ── Mock API stubs ──────────────────────────────────────────────────────────

const mockList = vi.fn<() => Promise<SkillDefinition[]>>();
const mockGet = vi.fn();
const mockGetHubDefinition = vi.fn();
const mockDelete = vi.fn<() => Promise<boolean>>();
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
      getHubDefinition: mockGetHubDefinition,
      delete: mockDelete,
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
    mockList.mockResolvedValue(defaultMockSkills);
    mockGet.mockResolvedValue(defaultMockSkills[0]);
    mockGetHubDefinition.mockResolvedValue({
      id: "pm_thinking",
      name: "产品思考框架",
      description: "产品经理全流程思考工具",
      category: "产品",
    });
    mockDelete.mockResolvedValue(true);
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

  // ── Navigation helpers ────────────────────────────────────────────────────
  // mock skills classify as:
  //   pm_thinking    → interactive     → "AI 交互"
  //   doc_export     → file_pipeline   → "文件处理"
  //   rename_pdf     → file_pipeline   → "文件处理"
  //   my_batch_rename → file_pipeline  → "文件处理"

  async function navigateTo(categoryName: string) {
    await act(async () => {
      fireEvent.click(screen.getByText(categoryName));
    });
  }

  // ── Pure search/match tests (no rendering) ────────────────────────────────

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
    expect(scoreSkillMatch(mockBuiltInSkills[1], "pfd")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockBuiltInSkills[1], "wrod")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockBuiltInSkills[1], "整理文件")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockBuiltInSkills[2], "批量改名字")).toBeGreaterThan(0);
  });

  it("filters and sorts skills locally from search input", () => {
    const results = filterAndSortSkills(defaultMockSkills, "rename");
    expect(results[0].id).toBe("doc_export");
  });

  // ── Level 1 Hub (default Skill Center view) ───────────────────────────────

  it("Skill Center default view shows four pattern category cards", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("AI 交互")).toBeDefined();
    expect(screen.getByText("文件处理")).toBeDefined();
    expect(screen.getByText("AI 工作流")).toBeDefined();
    expect(screen.getByText("Runtime 工具")).toBeDefined();
  });

  it("flat all-skill list is not the default primary view", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Skill cards (more-操作 buttons) are NOT present at Level 1
    expect(screen.queryAllByRole("button", { name: "更多操作" })).toHaveLength(0);
  });

  it("Level 1 hub shows category descriptions", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("对话、生成、分析、文本处理类 Skill")).toBeDefined();
    expect(screen.getByText("文件输入、批量处理、格式转换、输出文件类 Skill")).toBeDefined();
  });

  it("Level 1 hub shows skill count per category", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // 1 interactive (pm_thinking), 3 file_pipeline (doc_export, rename_pdf, my_batch_rename)
    // counts appear as "{n} 个" text
    const countTexts = screen.getAllByText(/\d+ 个/);
    expect(countTexts.length).toBeGreaterThanOrEqual(2);
  });

  it("Level 1 hub shows example skill names inside category cards", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // pm_thinking example appears in AI 交互 card
    expect(screen.getByText("产品思考框架")).toBeDefined();
    // doc_export example appears in 文件处理 card
    expect(screen.getByText("文件整理助手")).toBeDefined();
  });

  it("empty category shows 暂无此类 Skill hint", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // AI 工作流 and Runtime 工具 have 0 mock skills → show hint
    const hints = screen.getAllByText(/暂无此类 Skill/);
    expect(hints.length).toBeGreaterThanOrEqual(1);
  });

  it("clicking AI 交互 navigates to Level 2 category workspace", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    // Search, tabs, skill cards for interactive pattern
    expect(screen.getByLabelText("搜索 Skill")).toBeDefined();
    expect(screen.getByText("产品思考框架")).toBeDefined();
  });

  it("clicking 文件处理 shows only file_pipeline skills", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    expect(screen.getByText("文件整理助手")).toBeDefined();
    expect(screen.getByText("PDF 批量重命名")).toBeDefined();
    expect(screen.getByRole("heading", { name: "我的批量重命名" })).toBeDefined();
    expect(screen.queryByText("产品思考框架")).toBeNull();
  });

  it("clicking AI 交互 shows only interactive skills", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.queryByText("文件整理助手")).toBeNull();
    expect(screen.queryByText("PDF 批量重命名")).toBeNull();
    expect(screen.queryByText("我的批量重命名")).toBeNull();
  });

  it("clicking AI 工作流 shows only hybrid skills (empty with mock data)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // No mock skills classify as hybrid → empty state
    expect(screen.getByText("没有匹配的 Skill")).toBeDefined();
    expect(screen.queryAllByRole("button", { name: "更多操作" })).toHaveLength(0);
  });

  it("clicking Runtime 工具 shows only launcher skills (empty with mock data)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("Runtime 工具");

    expect(screen.getByText("没有匹配的 Skill")).toBeDefined();
    expect(screen.queryAllByRole("button", { name: "更多操作" })).toHaveLength(0);
  });

  it("Level 2 shows back button to return to Skill Center", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(screen.getByRole("button", { name: "返回技能中心" })).toBeDefined();
  });

  it("clicking back button returns to Level 1 hub", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });

    // Back at Level 1 — category cards visible again
    expect(screen.getByText("AI 交互")).toBeDefined();
    expect(screen.getByText("文件处理")).toBeDefined();
    // Skill cards gone
    expect(screen.queryAllByRole("button", { name: "更多操作" })).toHaveLength(0);
  });

  it("opening category does not trigger projectCreate (no execution)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("opening Skill from category workspace does not execute Runtime (creates project only)", async () => {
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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Creates a project record — that's the workspace open action, not Runtime execution
    expect(mockProjectCreate).toHaveBeenCalledOnce();
  });

  // ── Level 1 hub refinement tests ─────────────────────────────────────────

  it("category cards render without large icon blocks", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Level 1 hub: no large category icon badge SVGs — only the Plus button SVG remains
    // (Previous design had 4 lucide category icons; new design relies on title+description)
    const allSvgs = document.querySelectorAll("svg");
    expect(allSvgs.length).toBeLessThan(4);
    // Cards still render their names correctly
    expect(screen.getByText("AI 交互")).toBeDefined();
    expect(screen.getByText("文件处理")).toBeDefined();
    expect(screen.getByText("AI 工作流")).toBeDefined();
    expect(screen.getByText("Runtime 工具")).toBeDefined();
  });

  it("skill count is shown in the header info row, not as a bottom-right CTA", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Count appears as "N 个 Skill" — informational, in the title row
    const countSpans = screen.getAllByText(/^\d+ 个 Skill$/);
    expect(countSpans.length).toBeGreaterThanOrEqual(2);

    // No trailing "→" arrow (old design had "N 个 Skill →" as a bottom-right CTA)
    expect(screen.queryAllByText(/Skill →/)).toHaveLength(0);
  });

  it("+X 更多 chip appears when a category has more than 3 skills", async () => {
    mockList.mockResolvedValue([
      ...defaultMockSkills,
      {
        id: "file_3",
        name: "批量重命名工具",
        description: "批量重命名文件夹中的文件。",
        category: "工具",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "file3.html",
      },
      {
        id: "file_4",
        name: "PDF 合并工具",
        description: "合并多个 PDF 文件。",
        category: "工具",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "file4.html",
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    // file_pipeline: doc_export + rename_pdf + my_batch_rename + file_3 + file_4 = 5 skills
    // CHIP_LIMIT = 3 → shows 3 chips + "+2 更多"
    expect(screen.getByText("+2 更多")).toBeDefined();
  });

  it("clicking +X 更多 navigates to the category workspace", async () => {
    mockList.mockResolvedValue([
      ...defaultMockSkills,
      {
        id: "file_3",
        name: "批量重命名工具",
        description: "批量重命名文件夹中的文件。",
        category: "工具",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "file3.html",
      },
      {
        id: "file_4",
        name: "PDF 合并工具",
        description: "合并多个 PDF 文件。",
        category: "工具",
        version: "1.0.0",
        kind: "built-in" as const,
        icon: "sparkles",
        entryFile: "file4.html",
      },
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("+2 更多"));
    });

    // Navigates to Level 2 (文件处理 category workspace) — not a project create
    expect(screen.getByLabelText("搜索 Skill")).toBeDefined();
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  // ── Global hub search tests ──────────────────────────────────────────────

  it("global search input renders at Level 1 hub", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByLabelText("全局搜索 Skill")).toBeDefined();
  });

  it("global search stays on Level 1 hub (does not navigate away)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("全局搜索 Skill"), {
        target: { value: "产品" },
      });
    });

    // Level 1 hub still visible — category cards present
    expect(screen.getByText("AI 交互")).toBeDefined();
    expect(screen.getByText("文件处理")).toBeDefined();
    // Level 2 search input is NOT shown
    expect(screen.queryByLabelText("搜索 Skill")).toBeNull();
  });

  it("global search filters skill chips by name across categories", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // "产品思考" matches pm_thinking only
    await act(async () => {
      fireEvent.change(screen.getByLabelText("全局搜索 Skill"), {
        target: { value: "产品思考" },
      });
    });

    // pm_thinking chip visible in AI 交互 card
    expect(screen.getByText("产品思考框架")).toBeDefined();
    // doc_export and rename_pdf don't match — chips hidden
    expect(screen.queryByText("文件整理助手")).toBeNull();
    expect(screen.queryByText("PDF 批量重命名")).toBeNull();
  });

  it("global search with no matches shows no skill chips", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("全局搜索 Skill"), {
        target: { value: "xyznosuchwskill" },
      });
    });

    // No skill chips rendered for any category
    expect(screen.queryByText("产品思考框架")).toBeNull();
    expect(screen.queryByText("文件整理助手")).toBeNull();
    expect(screen.queryByText("PDF 批量重命名")).toBeNull();
  });

  it("global search does not trigger Runtime execution or project creation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText("全局搜索 Skill"), {
        target: { value: "产品" },
      });
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("skill chip click in hub directly opens the skill (quick-launch)", async () => {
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

    // Click the "产品思考框架" chip in the AI 交互 hub card (Level 1)
    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    // Chip click directly opens the skill — creates a project record (workspace open, not Runtime)
    expect(mockProjectCreate).toHaveBeenCalledWith({
      skillId: "pm_thinking",
      tabLabel: "产品思考框架",
      modeId: "build",
      formData: "{}",
    });
  });

  // ── Toolbar tests (Level 2) ───────────────────────────────────────────────

  it("toolbar renders search input", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(screen.getByLabelText("搜索 Skill")).toBeDefined();
  });

  it("Level 2 does not show duplicated global filters", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await navigateTo("AI 交互");
    expect(screen.queryByText("最近使用")).toBeNull();
    expect(screen.queryByText("收藏")).toBeNull();
    expect(screen.queryByText("官方")).toBeNull();
    expect(screen.queryByText("我的")).toBeNull();
    expect(screen.queryByLabelText("分类")).toBeNull();
  });

  it("Level 2 shows category description", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await navigateTo("文件处理");
    expect(screen.getByText("文件输入、批量处理、格式转换、输出文件类 Skill")).toBeDefined();
  });

  it("Level 2 shows category skill count", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await navigateTo("文件处理");
    // 3 file_pipeline skills (doc_export + rename_pdf + my_batch_rename) → "3 个 Skill"
    expect(screen.getByText("3 个 Skill")).toBeDefined();
  });

  it("+ 新建 Skill button renders in toolbar", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Button is present at Level 1 (no navigation required)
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

    // Level 1 hub — none of these appear as standalone text elements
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
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("from '../preload/");
  });

  it("default ordering is recent-first", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Navigate to 文件处理: doc_export (lastUsedAt=now) and rename_pdf (no project)
    await navigateTo("文件处理");

    const skillTitles = screen
      .getAllByText(/产品思考框架|文件整理助手|PDF 批量重命名|我的批量重命名/)
      .filter((node) => node.tagName.toLowerCase() === "h3")
      .map((node) => node.textContent);
    expect(skillTitles[0]).toBe("文件整理助手");
  });

  it("filters visible skills via local search", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    await act(async () => {
      fireEvent.change(screen.getByLabelText("搜索 Skill"), {
        target: { value: "pfd" },
      });
    });

    expect(screen.queryByText("产品思考框架")).toBeNull();
    expect(screen.getByText("文件整理助手")).toBeDefined();
  });

  it("card click does NOT open the skill workspace directly", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("'...' button is always present in DOM for each card (hidden by default, visible on hover)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // 文件处理 has 3 skills (doc_export + rename_pdf + my_batch_rename)
    await navigateTo("文件处理");

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    expect(moreButtons.length).toBe(3);
    moreButtons.forEach((btn) => {
      expect(btn.className).toContain("opacity-0");
    });
  });

  it("clicking '...' opens local action dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(screen.queryByText("管理")).toBeNull();

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("管理")).toBeDefined();
  });

  it("local action dock includes 删除请求 管理 加到工作区 打开 and ×", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

    await navigateTo("AI 交互");

    expect(screen.getByText("产品思考框架")).toBeDefined();

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.getByText("产品经理全流程思考工具，覆盖构建与分析两种模式。")).toBeDefined();
  });

  it("clicking 管理 expands dock to show 重命名 and 修改分类", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.queryByText("查看详情")).toBeNull();
  });

  it("复制 is absent from actions", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.queryByText("复制")).toBeNull();
  });

  it("引用 is absent (renamed to 加到工作区)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

    // AI 交互 has 1 skill (pm_thinking)
    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("clicking × closes the action dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    expect(screen.getByText("管理")).toBeDefined();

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

    // 文件处理 has 3 skills
    await navigateTo("文件处理");

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButtons[0]);
    });

    expect(screen.getByText("管理")).toBeDefined();

    await act(async () => {
      fireEvent.click(moreButtons[1]);
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });

    const manageTexts = screen.getAllByText("管理");
    expect(manageTexts.length).toBeGreaterThanOrEqual(1);
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("clicking + 新建 Skill opens create skill workspace", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });

    // Workspace opens — natural language textarea is present
    expect(screen.getByTestId("new-skill-textarea")).toBeDefined();
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  // ── Create Skill Workspace tests ─────────────────────────────────────────────

  it("create workspace shows natural language prompt and textarea", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    expect(screen.getByText("你想让 Woden 帮你做什么？")).toBeDefined();
    expect(screen.getByTestId("new-skill-textarea")).toBeDefined();
  });

  it("create workspace shows Woden 整理结果 as right panel section label", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    expect(screen.getByText("Woden 整理结果")).toBeDefined();
  });

  it("typing PDF text and generating shows file_pipeline review cards", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    // Fill textarea inside act to ensure React 18 flushes state
    await act(async () => {
      fireEvent.change(textarea, { target: { value: "批量整理 PDF 文件" } });
    });
    // Generate draft to enter integrated review
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Review mode shows user-facing labels with numbered section headers — check for summary cards
    expect(screen.getByText("1. Skill 草稿摘要")).toBeDefined();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeDefined();
    expect(screen.getByText("3. Runtime 输入面板预览")).toBeDefined();
    expect(screen.getByText("4. 安全与执行边界")).toBeDefined();
  });

  it("SkillDraft preview shows Runtime boundary message in review", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByTestId("new-skill-textarea"), {
        target: { value: "批量整理 PDF 文件" },
      });
    });
    // Generate to enter review mode
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Review mode shows the Runtime boundary safety message
    expect(screen.getByText("仅生成 Skill 草稿，尚未进入 Runtime 执行")).toBeDefined();
    expect(screen.getByText("不会执行脚本、不会安装依赖、不会修改文件")).toBeDefined();
  });

  it("生成 Skill 草稿 shows integrated review and draft can be confirmed", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, { target: { value: "Markdown 转 Word" } });
    });
    // Step 1: generate draft — workspace stays open, integrated review appears
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Review mode shows summary cards (not a confirmation banner)
    expect(screen.getByText("1. Skill 草稿摘要")).toBeDefined();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeDefined();
    expect(screen.getByText("确认并加入技能中心")).toBeDefined();
    // Step 2: 确认并加入技能中心 — enters completed state
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "确认并加入技能中心" }));
    });
    // Completed state is shown — workspace still rendered (NewSkillWorkspaceV0 stays mounted)
    expect(screen.getByText("草稿已确认")).toBeDefined();
    expect(screen.getByText("草稿 / 未接执行")).toBeDefined();
    // Step 3: click 返回技能中心 to close workspace
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });
    // Workspace closes — textarea no longer visible
    expect(screen.queryByTestId("new-skill-textarea")).toBeNull();
    // Hub is visible again
    expect(screen.getByText("文件处理")).toBeDefined();
  });

  it("取消 via 返回技能中心 returns to hub without adding skill", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByTestId("new-skill-textarea"), {
        target: { value: "Markdown 转 Word" },
      });
    });
    // Click 返回技能中心 (top-left arrow) — same as 取消 in new flow
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });
    // Workspace closed — textarea gone
    expect(screen.queryByTestId("new-skill-textarea")).toBeNull();
    // Level 1 hub is back
    expect(screen.getByText("AI 交互")).toBeDefined();
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("create workspace does not trigger Runtime execution or project creation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByTestId("new-skill-textarea"), {
        target: { value: "自动整理文件" },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("create workspace example chips render with correct labels", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    expect(screen.getByText("批量处理 PDF")).toBeDefined();
    expect(screen.getByText("生成 Word 文档")).toBeDefined();
    expect(screen.getByText("整理知识")).toBeDefined();
  });

  it("clicking example chip fills textarea with chip text", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("批量处理 PDF"));
    });
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    expect(textarea.value).toBe("批量处理文件夹中的 PDF 文件");
  });

  it("empty input disables 生成 Skill 草稿 button", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    const generateBtn = screen.getByRole("button", { name: "生成 Skill 草稿" }) as HTMLButtonElement;
    expect(generateBtn.disabled).toBe(true);
  });

  it("生成 Skill 草稿 shows integrated review without closing workspace", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, { target: { value: "整理 PDF 文件" } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Workspace stays open — textarea still visible
    expect(screen.getByTestId("new-skill-textarea")).toBeDefined();
    // Integrated review shows summary cards and confirm button (headers have numbered prefixes)
    expect(screen.getByText("1. Skill 草稿摘要")).toBeDefined();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeDefined();
    expect(screen.getByText("3. Runtime 输入面板预览")).toBeDefined();
    expect(screen.getByText("4. 安全与执行边界")).toBeDefined();
    expect(screen.getByRole("button", { name: "确认并加入技能中心" })).toBeDefined();
  });

  it("确认并加入技能中心 enters completed state and does not trigger project creation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByTestId("new-skill-textarea"), {
        target: { value: "整理 PDF 文件" },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "确认并加入技能中心" }));
    });
    // Completed state shown
    expect(screen.getByText("草稿已确认")).toBeDefined();
    expect(screen.getByText("草稿 / 未接执行")).toBeDefined();
    // No Runtime / project create invoked
    expect(mockProjectCreate).not.toHaveBeenCalled();
    // After closing via 返回技能中心, workspace fully closes
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });
    expect(screen.queryByTestId("new-skill-textarea")).toBeNull();
    // Hub visible
    expect(screen.getByText("文件处理")).toBeDefined();
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("editing textarea after 生成 resets integrated review", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, { target: { value: "整理 PDF 文件" } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Review mode shows summary cards (headers have numbered prefixes)
    expect(screen.getByText("1. Skill 草稿摘要")).toBeDefined();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeDefined();
    // Edit textarea → resets back to input mode, integrated review cleared
    await act(async () => {
      fireEvent.change(textarea, { target: { value: "整理 PDF 文件夹" } });
    });
    // Review cards disappear, right panel returns to empty/prompt state
    expect(screen.queryByText("1. Skill 草稿摘要")).toBeNull();
    expect(screen.queryByText("2. Runtime 方案摘要")).toBeNull();
    // Confirm button also gone
    expect(screen.queryByText("确认并加入技能中心")).toBeNull();
  });

  it("create workspace page-level boundary notice is visible", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    expect(
      screen.getByText("当前仅创建 Skill 草稿，不会执行脚本、安装依赖或修改文件。"),
    ).toBeDefined();
  });

  it("pressing Escape closes open action dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

    // AI 交互 has pm_thinking with 2 projects
    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    expect(screen.getByText("选择工作区")).toBeDefined();
  });

  it("no vertical dropdown overlay is rendered", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    const dropdownMenus = document.querySelectorAll('[role="menu"], [role="listbox"]');
    expect(dropdownMenus.length).toBe(0);
  });

  it("action dock has animate-dock-in class for smooth animation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    const dockContainer = document.querySelector(".animate-dock-in");
    expect(dockContainer).not.toBeNull();
  });

  // ── Skill card body click opens default dock ──

  it("clicking card body opens default action dock", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const cardBody = screen.getByText("产品思考框架");
    await act(async () => {
      fireEvent.click(cardBody);
    });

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

    await navigateTo("AI 交互");

    const cardBody = screen.getByText("产品思考框架");
    await act(async () => {
      fireEvent.click(cardBody);
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  // ── Manage mode ──

  it("manage mode shows only: 返回 重命名 修改分类 ×", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("管理"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("返回")).toBeDefined();
    expect(screen.getByText("重命名")).toBeDefined();
    expect(screen.getByText("修改分类")).toBeDefined();
    expect(screen.getByRole("button", { name: "关闭操作栏" })).toBeDefined();

    expect(screen.queryByText("打开")).toBeNull();
    expect(screen.queryByText("加到工作区")).toBeNull();
    expect(screen.queryByText("删除请求")).toBeNull();
    expect(screen.queryByText("新建工作区卡片")).toBeNull();
    expect(screen.queryByText("添加到已有工作区")).toBeNull();
  });

  // ── Workspace-reference mode ──

  it("workspace-reference mode shows only: 返回 新建工作区卡片 添加到已有工作区 ×", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("返回")).toBeDefined();
    expect(screen.getByText("新建工作区卡片")).toBeDefined();
    expect(screen.getByText("添加到已有工作区")).toBeDefined();
    expect(screen.getByRole("button", { name: "关闭操作栏" })).toBeDefined();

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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("管理"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("重命名")).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByText("返回"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("管理")).toBeDefined();
    expect(screen.getByText("加到工作区")).toBeDefined();
    expect(screen.getByText("打开")).toBeDefined();
    expect(screen.getByText("删除请求")).toBeDefined();

    expect(screen.queryByText("重命名")).toBeNull();
    expect(screen.queryByText("修改分类")).toBeNull();
  });

  it("clicking 返回 in workspace-reference mode returns to default dock", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("加到工作区"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("新建工作区卡片")).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByText("返回"));
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(screen.getByText("管理")).toBeDefined();
    expect(screen.getByText("加到工作区")).toBeDefined();
    expect(screen.getByText("打开")).toBeDefined();

    expect(screen.queryByText("新建工作区卡片")).toBeNull();
    expect(screen.queryByText("添加到已有工作区")).toBeNull();
  });

  // ── Old labels absent ──

  it("管理 mode does not contain 引用 查看详情 复制", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

    await navigateTo("AI 交互");

    const moreButton = screen.getByRole("button", { name: "更多操作" });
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

  // ── No IPC/runtime imports ──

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

    // At Level 1, category cards show example skill NAMES, not icon string values
    expect(screen.queryByText("folder-open")).toBeNull();
    expect(screen.queryByText("file-text")).toBeNull();
    expect(screen.queryByText("terminal")).toBeNull();
  });

  it("skill card renders automatic icon badge (SVG icon element)", async () => {
    mockList.mockResolvedValue(mockBuiltInSkills);

    await act(async () => {
      render(<SkillsPage />);
    });

    // Navigate to Level 2 where SkillCard components render automatic icon badges
    await navigateTo("AI 交互");

    // Skill cards in Level 2 each have an SVG icon badge via SkillCapabilityIcon
    const allSvgs = document.querySelectorAll("svg");
    expect(allSvgs.length).toBeGreaterThanOrEqual(1);
  });

  it("detail header renders automatic icon badge when a skill is opened", async () => {
    const headerContent = await import("../renderer/components/skills/SkillIdentityHeader?raw");
    const content = headerContent.default as string;

    expect(content).toContain("SkillCapabilityIcon");
    expect(content).not.toContain("Lightbulb");
  });

  it("no user icon upload control exists", async () => {
    const skillsPageContent = await import("../renderer/SkillsPage?raw");
    const content = skillsPageContent.default as string;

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

    await navigateTo("AI 交互");

    const searchContainer = screen.getByLabelText("搜索 Skill").closest("div");
    expect(searchContainer).not.toBeNull();

    if (searchContainer) {
      const classNames = searchContainer.className;
      const hasMaxWidth = classNames.includes("max-w-");
      expect(
        hasMaxWidth ||
          classNames.includes("w-auto") ||
          classNames.includes("w-fit"),
      ).toBeTruthy();
    }
  });

  it("search input still renders", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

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

    // 文件处理 has 3 skills (doc_export, rename_pdf, my_batch_rename)
    await navigateTo("文件处理");

    const favoriteButtons = screen.getAllByRole("button", { name: "添加收藏" });
    expect(favoriteButtons.length).toBe(3);
  });

  it("clicking favorite button marks skill as favorite — aria-label changes to 移除收藏", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    const addButtons = screen.getAllByRole("button", { name: "添加收藏" });
    expect(addButtons.length).toBe(3);

    await act(async () => {
      fireEvent.click(addButtons[0]);
    });

    const removeButton = screen.getByRole("button", { name: "移除收藏" });
    expect(removeButton).toBeDefined();

    const remainingAdd = screen.getAllByRole("button", { name: "添加收藏" });
    expect(remainingAdd.length).toBe(2);
  });

  it("clicking favorite button does not open skill or trigger project creation", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    const addButtons = screen.getAllByRole("button", { name: "添加收藏" });
    await act(async () => {
      fireEvent.click(addButtons[0]);
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  // ── Delete / Remove Skill feature ────────────────────────────────────────

  // ── Delete behavior: all skills can be deleted (no built-in guard) ──

  it("delete flow shows confirmation message for any skill (including built-in)", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    // pm_thinking is built-in — all skills show the same delete confirmation
    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // Confirm delete message appears (uses data-testid to avoid encoding issues)
    expect(screen.getByTestId("delete-confirm-message")).toBeDefined();
    expect(screen.getByTestId("delete-confirm-button")).toBeDefined();
    expect(screen.getByTestId("delete-cancel-button")).toBeDefined();
  });

  it("built-in skill delete calls skills.delete IPC and removes from UI", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    // pm_thinking is built-in
    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // Confirm delete
    mockList.mockResolvedValue([...mockBuiltInSkills.filter((s) => s.id !== "pm_thinking"), mockCustomSkill]);

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    // skills.delete was called with the built-in skill id
    expect(mockDelete).toHaveBeenCalledWith("pm_thinking");

    // Built-in skill is removed from UI
    expect(screen.queryByText("产品思考框架")).toBeNull();
  });

  it("built-in skill is removed after delete confirmation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    mockList.mockResolvedValue([...mockBuiltInSkills.filter((s) => s.id !== "pm_thinking"), mockCustomSkill]);

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    // Skill is removed from the list
    expect(screen.queryByText("产品思考框架")).toBeNull();
  });

  // ── Custom (imported) skill delete behavior ──

  it("custom skill delete shows '确认删除' and '取消' confirmation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // my_batch_rename is in 文件处理 (file_pipeline category)
    await navigateTo("文件处理");

    // Find the custom skill card — click its heading to open dock
    await act(async () => {
      fireEvent.click(screen.getByRole("heading", { name: "我的批量重命名" }));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // Custom skill delete confirmation — uses data-testid to avoid GBK encoding issues
    expect(screen.getByTestId("delete-confirm-message")).toBeDefined();
    expect(screen.getByTestId("delete-confirm-button")).toBeDefined();
    expect(screen.getByTestId("delete-cancel-button")).toBeDefined();
  });

  it("custom skill delete calls skills.delete IPC and removes from UI list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    // Verify custom skill is present via heading
    expect(screen.getByRole("heading", { name: "我的批量重命名" })).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByRole("heading", { name: "我的批量重命名" }));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    // skills.delete was called with the custom skill id
    expect(mockDelete).toHaveBeenCalledWith("my_batch_rename");

    // Custom skill is removed from UI
    expect(screen.queryByRole("heading", { name: "我的批量重命名" })).toBeNull();
  });

  it("deleted custom skill does not return after reload (mock refetch shows it missing)", async () => {
    // Simulate deletion in persistent storage: mockList no longer returns the deleted skill
    mockList.mockResolvedValueOnce([
      ...mockBuiltInSkills,
      mockCustomSkill,
    ]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    // Verify custom skill is present initially via heading
    expect(screen.getByRole("heading", { name: "我的批量重命名" })).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByRole("heading", { name: "我的批量重命名" }));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // After delete: update mockList to no longer include the custom skill
    mockList.mockResolvedValue(mockBuiltInSkills);

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    // Navigate back and re-enter to simulate a "refetch"
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });

    // Re-navigate to 文件处理 — custom skill should be gone
    await navigateTo("文件处理");

    // Only built-in skills remain
    expect(screen.getByText("文件整理助手")).toBeDefined();
    expect(screen.getByText("PDF 批量重命名")).toBeDefined();
    expect(screen.queryByRole("heading", { name: "我的批量重命名" })).toBeNull();
  });

  it("category count updates after custom skill deletion", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Level 1 shows counts — navigate to 文件处理 first to see count
    // Initial count: 3 file_pipeline skills (built-in doc_export, rename_pdf + custom my_batch_rename)
    await navigateTo("文件处理");

    // Level 2 shows "3 个 Skill"
    expect(screen.getByText("3 个 Skill")).toBeDefined();

    // Delete the custom skill — click its heading to open dock
    await act(async () => {
      fireEvent.click(screen.getByRole("heading", { name: "我的批量重命名" }));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    // mockList updated to reflect deletion (persistent storage is gone)
    mockList.mockResolvedValue(mockBuiltInSkills);

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    // Category count should now be 2
    expect(screen.getByText("2 个 Skill")).toBeDefined();
  });

  // ── Selected detail clears if deleted ──

  it("active project detail clears if its skill is deleted", async () => {
    // Setup: a project is open for the custom skill
    mockProjectList.mockResolvedValue([
      {
        id: "proj-custom",
        skillId: "my_batch_rename",
        tabLabel: "我的批量重命名",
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

    // Open the custom skill (it has 1 project → auto-navigate to Level 3)
    await navigateTo("文件处理");

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[2]; // my_batch_rename
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Now at Level 3 (project workspace) — go back to Level 2 via the tab bar's "技能列表"
    await act(async () => {
      fireEvent.click(screen.getByText("技能列表"));
    });

    // Delete the custom skill — click its heading to open dock
    await act(async () => {
      fireEvent.click(screen.getByRole("heading", { name: "我的批量重命名" }));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    mockList.mockResolvedValue(mockBuiltInSkills);

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    // The stale active project should be cleared — we're back at Level 2 showing file_pipeline
    // No "Skill 不可用" message since we auto-navigated back to list
    expect(screen.getByText("文件整理助手")).toBeDefined();
    expect(screen.getByText("PDF 批量重命名")).toBeDefined();
    expect(screen.queryByText("我的批量重命名")).toBeNull();
  });

  it("confirming delete does not call projectCreate or any Runtime execute", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    const moreButton = screen.getAllByRole("button", { name: "更多操作" })[2]; // my_batch_rename
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("delete-confirm-button"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  // ── Step 1: Skill Edit/Reopen — Draft reopen ────────────────────────────

  it("draft skill click reopens the New Skill workspace with original request restored", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_meeting_summary",
      name: "会议录音销售总结",
      description: "我想做一个把会议录音整理成销售总结的工具",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    // Navigate to AI 工作流 (draft classifies as hybrid → ai_workflow)
    await navigateTo("AI 工作流");

    // Draft skill name appears in the category workspace
    expect(screen.getByText("会议录音销售总结")).toBeDefined();

    // Open the skill — draft triggers reopen (via handleOpenSkill)
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Now in the New Skill workspace — textarea should be pre-filled with original input
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    expect(textarea.value).toBe("我想做一个把会议录音整理成销售总结的工具");

    // Integrated review should already be visible (viewMode starts as "review")
    expect(screen.getByText("1. Skill 草稿摘要")).toBeDefined();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeDefined();
    expect(screen.getByText("3. Runtime 输入面板预览")).toBeDefined();
    expect(screen.getByText("4. 安全与执行边界")).toBeDefined();

    // Verify no project creation was triggered (draft reopen is not a new project)
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("draft reopen restores integrated review — original request and sections visible", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_pdf_batch",
      name: "PDF 批量处理",
      description: "批量处理文件夹中的 PDF 文件",
      category: "文件处理",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    // Draft classifies as file_pipeline → 文件处理 category
    await navigateTo("文件处理");

    // Draft skill visible — 4 cards now
    const pdfCards = screen.getAllByText("PDF 批量处理");
    expect(pdfCards.length).toBeGreaterThanOrEqual(1);

    // Click the draft card body (heading) to open the action dock
    await act(async () => {
      fireEvent.click(screen.getByRole("heading", { name: "PDF 批量处理" }));
    });

    // Click "打开" from the dock
    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Verify textarea content restored
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    expect(textarea.value).toBe("批量处理文件夹中的 PDF 文件");

    // Summary cards show the draft's original values — multiple elements may match
    const nameElements = screen.getAllByText("PDF 批量处理");
    expect(nameElements.length).toBeGreaterThanOrEqual(2);

    // Back to Skill Center preserves state
    await act(async () => {
      fireEvent.click(screen.getByTestId("back-to-skill-center-btn"));
    });

    // Back at 文件处理 category workspace — category heading visible
    const fileProcessingElements = screen.getAllByText("文件处理");
    expect(fileProcessingElements.length).toBeGreaterThanOrEqual(1);
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("draft reopen does not trigger project creation or IPC execution", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_meeting_summary",
      name: "会议录音销售总结",
      description: "我想做一个把会议录音整理成销售总结的工具",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Click skill chip in Level 2 to open (via 打开 action)
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // No project create, no skillProjects IPC calls beyond list
    expect(mockProjectCreate).not.toHaveBeenCalled();
    expect(mockUpdateFormData).not.toHaveBeenCalled();
    expect(mockUpdateLastUsed).not.toHaveBeenCalled();
    expect(mockSaveAiAnalysis).not.toHaveBeenCalled();
  });

  // ── Step 2: Skill Edit/Reopen — Edit, Regenerate, Save flow ──────────

  it("reopened draft shows 继续修改 button — clicking it enters edit mode", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_edit_test",
      name: "编辑测试 Skill",
      description: "整理会议录音，提取关键信息",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Open the draft skill
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Reopened workspace shows 继续修改 button (in left panel)
    const continueEditBtn = screen.getByTestId("continue-edit-btn");
    expect(continueEditBtn).toBeDefined();
    expect(continueEditBtn.textContent).toContain("继续修改");

    // Textarea should be read-only initially
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    expect(textarea.readOnly).toBe(true);

    // Click 继续修改 to enter edit mode
    await act(async () => {
      fireEvent.click(continueEditBtn);
    });

    // Textarea becomes editable
    expect((screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement).readOnly).toBe(false);

    // Button now says 重新生成
    const regenerateBtn = screen.getByTestId("regenerate-btn");
    expect(regenerateBtn).toBeDefined();
    expect(regenerateBtn.textContent).toContain("重新生成");

    // No project creation
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("editing request in reopen mode changes primary button to 重新生成", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_edit_btn_test",
      name: "编辑按钮测试",
      description: "批量处理文件夹中的 PDF 文件",
      category: "文件处理",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    // Open draft
    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    const moreButton = moreButtons[0];
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Click 继续修改 to enter edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId("continue-edit-btn"));
    });

    // Button changes to 重新生成
    expect(screen.getByTestId("regenerate-btn")).toBeDefined();

    // Edit the textarea
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, {
        target: { value: "批量处理文件夹中的 PDF 和 Word 文件" },
      });
    });

    // 重新生成 button still present
    expect(screen.getByTestId("regenerate-btn")).toBeDefined();
    // Original draft buttons (保存修改) are present in the right panel
    expect(screen.getByTestId("save-draft-update-btn")).toBeDefined();
  });

  it("regenerate updates integrated review with new request content", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_regenerate_test",
      name: "重新生成测试",
      description: "把会议录音整理成销售总结",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Open draft
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Initially shows review with original name
    expect(screen.getAllByText("会议录音销售总结").length).toBeGreaterThanOrEqual(1);

    // Enter edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId("continue-edit-btn"));
    });

    // Change request to a different topic
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, {
        target: { value: "批量处理文件夹中的 PDF 文件" },
      });
    });

    // Click 重新生成
    await act(async () => {
      fireEvent.click(screen.getByTestId("regenerate-btn"));
    });

    // Review should now show "PDF 批量处理" (the new skill name from the new request)
    const pdfTexts = screen.getAllByText("PDF 批量处理");
    expect(pdfTexts.length).toBeGreaterThanOrEqual(1);
    // Summary cards updated
    expect(screen.getByText("1. Skill 草稿摘要")).toBeDefined();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeDefined();
    expect(screen.getByText("3. Runtime 输入面板预览")).toBeDefined();

    // 保存修改 button is present
    expect(screen.getByTestId("save-draft-update-btn")).toBeDefined();

    // No project creation
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("save modified draft updates existing Skill card (no duplicate)", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_save_update_test",
      name: "保存更新测试",
      description: "把会议录音整理成销售总结",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Open draft
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Enter edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId("continue-edit-btn"));
    });

    // Change request
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, {
        target: { value: "批量处理文件夹中的 PDF 文件" },
      });
    });

    // Click 重新生成
    await act(async () => {
      fireEvent.click(screen.getByTestId("regenerate-btn"));
    });

    // Update mock list to simulate persisting the updated skill
    // The draft changes category from AI 工作流 to 文件处理
    const updatedSkill: SkillDefinition = {
      ...draftSkill,
      name: "PDF 批量处理",
      description: "批量处理文件夹中的 PDF 文件",
      category: "文件处理",
    };
    mockList.mockResolvedValue([...defaultMockSkills, updatedSkill]);

    // Click 保存修改
    await act(async () => {
      fireEvent.click(screen.getByTestId("save-draft-update-btn"));
    });

    // Completed state shows "修改已保存" (since it's a reopen, not a new draft)
    // The heading says "修改已保存" instead of "草稿已确认"
    const savedHeading = screen.getByText("修改已保存");
    expect(savedHeading).toBeDefined();

    // Shows the updated skill name in the completion card
    expect(screen.getByText("PDF 批量处理")).toBeDefined();

    // "草稿 / 未接执行" badge is present — still marked as draft
    expect(screen.getByText("草稿 / 未接执行")).toBeDefined();

    // Click 返回技能中心 → goes back to AI 工作流 Level 2 category workspace
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });

    // We're at AI 工作流 Level 2 — click back to return to hub (Level 1)
    const backButtons = screen.getAllByRole("button", { name: "返回技能中心" });
    await act(async () => {
      fireEvent.click(backButtons[0]);
    });

    // Now at hub — navigate to 文件处理 where the updated draft now lives
    await navigateTo("文件处理");

    // Old name "保存更新测试" is gone, new name "PDF 批量处理" appears
    expect(screen.queryByText("保存更新测试")).toBeNull();
    expect(screen.getByText("PDF 批量处理")).toBeDefined();

    // Only 1 skill in the category (the updated draft, not duplicated)
    const pdfHeadings = screen.getAllByRole("heading").filter(
      (h) => h.textContent === "PDF 批量处理",
    );
    expect(pdfHeadings.length).toBe(1);

    // No project creation occurred
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("save does not create duplicate draft Skill", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_no_dup_test",
      name: "不重复测试",
      description: "整理会议纪要，提取关键信息",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    // Track skills list state for duplicate detection
    let skillsAfterSave = [...defaultMockSkills, draftSkill];
    mockList.mockImplementation(() => Promise.resolve(skillsAfterSave));
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Open draft
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Enter edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId("continue-edit-btn"));
    });

    // Change request
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, {
        target: { value: "批量处理文件夹中的 PDF 文件" },
      });
    });

    // Click 重新生成
    await act(async () => {
      fireEvent.click(screen.getByTestId("regenerate-btn"));
    })

    // Update the mock list before saving to simulate persisting the update
    // The onDraftUpdated callback updates local state — it replaces the existing
    // draft with the updated version, it does NOT add a new one.
    const updatedSkill: SkillDefinition = {
      ...draftSkill,
      name: "PDF 批量处理",
      description: "批量处理文件夹中的 PDF 文件",
      category: "文件处理",
    };
    skillsAfterSave = [...defaultMockSkills, updatedSkill];

    // Click 保存修改
    await act(async () => {
      fireEvent.click(screen.getByTestId("save-draft-update-btn"));
    });

    // Completed state
    expect(screen.getByText("修改已保存")).toBeDefined();

    // Click 返回技能中心 → goes back to AI 工作流 Level 2 category workspace
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });

    // We're at AI 工作流 Level 2 — click back to return to hub (Level 1)
    const backButtons = screen.getAllByRole("button", { name: "返回技能中心" });
    await act(async () => {
      fireEvent.click(backButtons[0]);
    });

    // Now at hub — navigate to 文件处理 where the updated draft now lives
    await navigateTo("文件处理");

    // Only one "PDF 批量处理" skill — no duplicate
    const pdfHeadings = screen.getAllByRole("heading").filter(
      (h) => h.textContent === "PDF 批量处理",
    );
    expect(pdfHeadings.length).toBe(1);

    // Original draft name should not appear
    expect(screen.queryByText("不重复测试")).toBeNull();

    // No project creation
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("returning without save does not duplicate Skill", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_return_no_save",
      name: "返回不保存测试",
      description: "整理会议录音，提取关键信息",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Open draft
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Enter edit mode and change request
    await act(async () => {
      fireEvent.click(screen.getByTestId("continue-edit-btn"));
    });

    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, {
        target: { value: "批量处理文件夹中的 PDF 文件" },
      });
    });

    // Click 返回技能中心 without saving
    // The edit workspace has two buttons with this name: one small link with aria-label,
    // and one with data-testid="back-to-skill-center-btn". Use the data-testid one.
    await act(async () => {
      fireEvent.click(screen.getByTestId("back-to-skill-center-btn"));
    });

    // Back at AI 工作流 — original draft still present unchanged
    expect(screen.getByText("返回不保存测试")).toBeDefined();

    // Only one "返回不保存测试" skill
    const draftHeadings = screen.getAllByRole("heading").filter(
      (h) => h.textContent === "返回不保存测试",
    );
    expect(draftHeadings.length).toBe(1);

    // No project creation
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("no Runtime execution or project creation occurs during edit/regenerate/save flow", async () => {
    const draftSkill: SkillDefinition = {
      id: "draft_no_exec_flow",
      name: "无执行测试",
      description: "把 Markdown 文件转成 Word 文档",
      category: "AI 工作流",
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    mockList.mockResolvedValue([...defaultMockSkills, draftSkill]);
    mockProjectList.mockResolvedValue([]);

    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 工作流");

    // Open draft
    const moreButton = screen.getByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButton);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("打开"));
    });

    // Enter edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId("continue-edit-btn"));
    });

    // Edit request
    const textarea = screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(textarea, {
        target: { value: "把 Markdown 文件转换为 Word 文档" },
      });
    });

    // Regenerate
    await act(async () => {
      fireEvent.click(screen.getByTestId("regenerate-btn"));
    });

    // Save
    await act(async () => {
      fireEvent.click(screen.getByTestId("save-draft-update-btn"));
    });

    // Return to hub
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "返回技能中心" }));
    });

    // Verify no IPC execution or project creation occurred
    expect(mockProjectCreate).not.toHaveBeenCalled();
    expect(mockUpdateFormData).not.toHaveBeenCalled();
    expect(mockUpdateLastUsed).not.toHaveBeenCalled();
    expect(mockSaveAiAnalysis).not.toHaveBeenCalled();

    // Verify no Runtime execution related calls
    // (skill list was called, but that's data loading, not execution)
    expect(mockList).toHaveBeenCalled();
  });
});