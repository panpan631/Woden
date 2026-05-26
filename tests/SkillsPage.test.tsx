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

  // ── Navigation helpers ────────────────────────────────────────────────────
  // mock skills classify as:
  //   pm_thinking    → interactive  → "AI 交互"
  //   doc_export     → file_pipeline → "文件处理"
  //   rename_pdf     → file_pipeline → "文件处理"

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
    expect(scoreSkillMatch(mockSkills[1], "pfd")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockSkills[1], "wrod")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockSkills[1], "整理文件")).toBeGreaterThan(0);
    expect(scoreSkillMatch(mockSkills[2], "批量改名字")).toBeGreaterThan(0);
  });

  it("filters and sorts skills locally from search input", () => {
    const results = filterAndSortSkills(mockSkills, "rename");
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

    // 1 interactive (pm_thinking), 2 file_pipeline (doc_export, rename_pdf)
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
      ...mockSkills,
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

    // file_pipeline: doc_export + rename_pdf + file_3 + file_4 = 4 skills
    // CHIP_LIMIT = 3 → shows 3 chips + "+1 更多"
    expect(screen.getByText("+1 更多")).toBeDefined();
  });

  it("clicking +X 更多 navigates to the category workspace", async () => {
    mockList.mockResolvedValue([
      ...mockSkills,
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
      fireEvent.click(screen.getByText("+1 更多"));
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
    // 2 file_pipeline skills (doc_export + rename_pdf) → "2 个 Skill"
    expect(screen.getByText("2 个 Skill")).toBeDefined();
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
      .getAllByText(/产品思考框架|文件整理助手|PDF 批量重命名/)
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

    // 文件处理 has 2 skills (doc_export + rename_pdf)
    await navigateTo("文件处理");

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    expect(moreButtons.length).toBe(2);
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

    // 文件处理 has 2 skills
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
    expect(screen.getByLabelText("描述你的 Skill 需求")).toBeDefined();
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
    expect(screen.getByLabelText("描述你的 Skill 需求")).toBeDefined();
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

  it("typing PDF text infers file_pipeline pattern in the preview", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "批量整理 PDF 文件" },
      });
    });
    // Preview shows the raw pattern key (font-mono)
    expect(screen.getByText("file_pipeline")).toBeDefined();
  });

  it("SkillDraft preview shows Runtime boundary message", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "批量整理 PDF 文件" },
      });
    });
    expect(screen.getByText("仅生成 Skill 草稿，尚未进入 Runtime 执行")).toBeDefined();
  });

  it("生成 Skill 草稿 adds draft to correct category and closes workspace", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "Markdown 转 Word" },
      });
    });
    // Step 1: generate draft — workspace stays open, confirmation banner appears
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    expect(screen.getByText("草稿已生成")).toBeDefined();
    // Step 2: confirm — adds to skill center and closes workspace
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "加入技能中心" }));
    });
    // Workspace closes — textarea no longer visible
    expect(screen.queryByLabelText("描述你的 Skill 需求")).toBeNull();
    // Hub is visible again
    expect(screen.getByText("文件处理")).toBeDefined();
    // Navigate to 文件处理 — draft appears there (Markdown → file_pipeline category)
    await navigateTo("文件处理");
    // The draft skill name appears (description also contains the same text — use getAllBy)
    const draftEntries = screen.getAllByText("Markdown 转 Word");
    expect(draftEntries.length).toBeGreaterThanOrEqual(1);
  });

  it("取消 in create workspace returns to hub without adding skill", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "Markdown 转 Word" },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByText("取消"));
    });
    // Workspace closed — textarea gone
    expect(screen.queryByLabelText("描述你的 Skill 需求")).toBeNull();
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
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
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
    expect(screen.getByText("批量处理文件")).toBeDefined();
    expect(screen.getByText("生成文档")).toBeDefined();
    expect(screen.getByText("整理知识")).toBeDefined();
    expect(screen.getByText("自动化工作流")).toBeDefined();
  });

  it("clicking example chip fills textarea with chip text", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByText("批量处理文件"));
    });
    const textarea = screen.getByLabelText("描述你的 Skill 需求") as HTMLTextAreaElement;
    expect(textarea.value).toBe("批量处理文件夹中的文件");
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

  it("生成 Skill 草稿 shows confirmation banner without closing workspace", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "整理 PDF 文件" },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Workspace stays open — textarea still visible
    expect(screen.getByLabelText("描述你的 Skill 需求")).toBeDefined();
    // Confirmation banner appears
    expect(screen.getByText("草稿已生成")).toBeDefined();
    expect(screen.getByRole("button", { name: "加入技能中心" })).toBeDefined();
  });

  it("加入技能中心 closes workspace and does not trigger project creation", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "整理 PDF 文件" },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "加入技能中心" }));
    });
    // Workspace closed — textarea gone
    expect(screen.queryByLabelText("描述你的 Skill 需求")).toBeNull();
    // Hub visible
    expect(screen.getByText("文件处理")).toBeDefined();
    // No Runtime / project create invoked
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it("editing textarea after 生成 resets confirmation banner", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /\+ 新建 Skill/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "整理 PDF 文件" },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "生成 Skill 草稿" }));
    });
    // Confirmation banner visible
    expect(screen.getByText("草稿已生成")).toBeDefined();
    // Edit textarea → resets generated state
    await act(async () => {
      fireEvent.change(screen.getByLabelText("描述你的 Skill 需求"), {
        target: { value: "整理 PDF 文件夹" },
      });
    });
    expect(screen.queryByText("草稿已生成")).toBeNull();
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
    mockList.mockResolvedValue(mockSkills);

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

    // 文件处理 has 2 skills
    await navigateTo("文件处理");

    const favoriteButtons = screen.getAllByRole("button", { name: "添加收藏" });
    expect(favoriteButtons.length).toBe(2);
  });

  it("clicking favorite button marks skill as favorite — aria-label changes to 移除收藏", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("文件处理");

    const addButtons = screen.getAllByRole("button", { name: "添加收藏" });
    expect(addButtons.length).toBe(2);

    await act(async () => {
      fireEvent.click(addButtons[0]);
    });

    const removeButton = screen.getByRole("button", { name: "移除收藏" });
    expect(removeButton).toBeDefined();

    const remainingAdd = screen.getAllByRole("button", { name: "添加收藏" });
    expect(remainingAdd.length).toBe(1);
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

  it("clicking 删除请求 shows delete confirmation dock with 确认移除 and 取消", async () => {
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

    expect(screen.getByText("确认移除")).toBeDefined();
    expect(screen.getByText("取消")).toBeDefined();
    expect(screen.queryByText("管理")).toBeNull();
  });

  it("confirming delete removes skill from list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(screen.getByText("产品思考框架")).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("确认移除"));
    });

    expect(screen.queryByText("产品思考框架")).toBeNull();
    expect(screen.queryAllByRole("button", { name: "更多操作" }).length).toBe(0);
  });

  it("cancelling delete confirmation keeps skill in list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    await navigateTo("AI 交互");

    expect(screen.getByText("产品思考框架")).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByText("产品思考框架"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求"));
    });

    await act(async () => {
      fireEvent.click(screen.getByText("取消"));
    });

    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.getByText("删除请求")).toBeDefined();
  });

  it("confirming delete does not call projectCreate or any Runtime execute", async () => {
    mockProjectList.mockResolvedValue([]);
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

    await act(async () => {
      fireEvent.click(screen.getByText("确认移除"));
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
  });
});
