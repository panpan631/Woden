import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SkillsPage } from "../renderer/SkillsPage";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";

const mockSkills: SkillDefinition[] = [
  {
    id: "pm_thinking",
    name: "产品思考框架",
    description: "产品经理全流程思考工具，覆盖构建与分析两种模式",
    category: "产品",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "sparkles",
    entryFile: "pm_thinking.html",
  },
  {
    id: "doc_export",
    name: "Document Export",
    description: "Export documents to various formats",
    category: "Convert",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "sparkles",
    entryFile: "doc_export.html",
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
    mockProjectList.mockResolvedValue([]);
    mockProjectCreate.mockImplementation(
      (params: { skillId: string; tabLabel: string; modeId: string; formData?: string }) => {
        const now = new Date().toISOString();
        const newProject: SkillProjectRecord = {
          id: "proj-1",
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

  it("renders 技能中心 heading", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("技能中心")).toBeDefined();
  });

  it("shows skill cards with category badge", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("产品思考框架")).toBeDefined();
    expect(screen.getByText("Document Export")).toBeDefined();
    expect(screen.getAllByText("通用工具").length).toBeGreaterThanOrEqual(1);
  });

  it("renders 打开 button on each skill card", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getAllByRole("button", { name: /^打开 / })).toHaveLength(mockSkills.length);
    expect(screen.getAllByText("打开")).toHaveLength(mockSkills.length);
  });

  it("renders more menu trigger on each skill card", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getAllByRole("button", { name: "更多操作" })).toHaveLength(mockSkills.length);
  });

  it("creates a new project and enters directly when skill has no projects", async () => {
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    const openButtons = screen.getAllByText("打开");
    await act(async () => {
      fireEvent.click(openButtons[0]);
    });

    expect(mockProjectCreate).toHaveBeenCalledWith({
      skillId: "pm_thinking",
      tabLabel: "产品思考框架",
      modeId: "build",
      formData: "{}",
    });
    expect(screen.queryByText("技能中心")).toBeNull();
  });

  it("enters workspace directly when skill has exactly one project", async () => {
    const now = new Date().toISOString();
    const existingProject: SkillProjectRecord = {
      id: "existing-1",
      skillId: "pm_thinking",
      tabLabel: "产品思考框架",
      modeId: "build",
      formData: "{}",
      aiAnalysis: null,
      lastUsedAt: now,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    mockProjectList.mockResolvedValue([existingProject]);

    await act(async () => {
      render(<SkillsPage />);
    });

    const openButtons = screen.getAllByText("打开");
    await act(async () => {
      fireEvent.click(openButtons[0]);
    });

    expect(mockProjectCreate).not.toHaveBeenCalled();
    expect(screen.queryByText("技能中心")).toBeNull();
  });

  it("shows workspace picker when skill has multiple projects", async () => {
    const now = new Date().toISOString();
    const projects: SkillProjectRecord[] = [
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
    ];
    mockProjectList.mockResolvedValue(projects);

    await act(async () => {
      render(<SkillsPage />);
    });

    const openButtons = screen.getAllByText("打开");
    await act(async () => {
      fireEvent.click(openButtons[0]);
    });

    expect(screen.getByText("选择工作区")).toBeDefined();
    expect(screen.getAllByText("产品思考框架").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("项目 A")).toBeDefined();
    expect(screen.getByText("项目 B")).toBeDefined();
    expect(screen.getByText("新建项目")).toBeDefined();
    expect(screen.queryByText("Cancel")).toBeNull();
  });

  it("renders all five Chinese menu items", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    const moreButtons = screen.getAllByRole("button", { name: "更多操作" });
    await act(async () => {
      fireEvent.click(moreButtons[0]);
    });

    expect(screen.getByText("重命名")).toBeDefined();
    expect(screen.getByText("修改分类")).toBeDefined();
    expect(screen.getByText("复制")).toBeDefined();
    expect(screen.getByText("查看详情")).toBeDefined();
    expect(screen.getByText("删除请求")).toBeDefined();
    expect(screen.queryByText("Delete Request")).toBeNull();
  });

  it("删除请求 remains a UI-only placeholder", async () => {
    const { SkillCardActionMenu } = await import("../renderer/components/skills/SkillCardActionMenu");
    const onDeleteRequest = vi.fn();

    await act(async () => {
      render(
        <SkillCardActionMenu
          onRename={() => {}}
          onRecategorize={() => {}}
          onDuplicate={() => {}}
          onViewDetails={() => {}}
          onDeleteRequest={onDeleteRequest}
          onClose={() => {}}
        />,
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByText("删除请求").closest("button")!);
    });

    expect(onDeleteRequest).toHaveBeenCalledOnce();
  });

  it("does not show unsafe labels", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    for (const word of ["启动", "执行", "运行", "Run", "Execute", "Install", "Deploy", "Publish", "Auto-fix"]) {
      expect(screen.queryAllByText(new RegExp(`^${word}$`, "i"))).toHaveLength(0);
    }
  });

  it("shows a single bottom 创建 Skill entry", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.queryAllByText("+ 创建 Skill")).toHaveLength(1);
    expect(screen.getByText("定义并整理一个新的 Skill")).toBeDefined();
    expect(screen.queryByText("Create Skill")).toBeNull();
  });

  it("does not show incomplete selection UI", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText("Select")).toBeNull();
  });

  it("does not introduce IPC or runtime imports", async () => {
    const skillsPageContent = await import("../renderer/SkillsPage?raw");
    const content = skillsPageContent.default as string;

    expect(content).not.toContain("runtimeMapper");
    expect(content).not.toContain("runtimePlan");
    expect(content).not.toContain("ipc");
  });
});
