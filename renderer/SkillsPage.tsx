import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Lightbulb, Plus, Search } from "lucide-react";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";
import type { SkillRuntimePattern } from "../shared/skillRuntimePattern";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillProjectPicker } from "./components/skills/SkillProjectPicker";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";
import { filterAndSortSkills } from "./components/skills/skillSearchMatcher";
import type { SkillFormState } from "./components/skills/skillPromptBuilder";
import { CategoryManagementPanel } from "./components/skills/CategoryManagementPanel";
import {
  SkillPatternCategoryHub,
  PATTERN_CATEGORY_DEFS,
  PATTERN_CATEGORY_LABELS,
} from "./components/skills/SkillPatternCategoryHub";
import { WodenEmptyState } from "./components/ui/woden-empty-state";
import { WodenPageHeader } from "./components/ui/woden-page-header";
import { WodenPageShell } from "./components/ui/woden-page-shell";
import { cn } from "./lib/utils";

type SkillTab = "recent" | "favorites" | "official" | "mine";

const TAB_LABELS: Record<SkillTab, string> = {
  recent: "最近使用",
  favorites: "收藏",
  official: "官方",
  mine: "我的",
};

const TABS: SkillTab[] = ["recent", "favorites", "official", "mine"];

/**
 * Classify a plain SkillDefinition into a SkillRuntimePattern using keyword
 * heuristics on name, description, category, and icon fields.
 *
 * Renderer-only — pure function, no I/O, no IPC.
 */
function classifySkillDefinitionPattern(skill: SkillDefinition): SkillRuntimePattern {
  const cat = (skill.category ?? "").toLowerCase();
  const desc = (skill.description ?? "").toLowerCase();
  const name = (skill.name ?? "").toLowerCase();
  const icon = (skill.icon ?? "").toLowerCase();

  // Launcher signals
  if (
    cat.includes("启动") ||
    cat.includes("launch") ||
    desc.includes("启动") ||
    desc.includes("launch") ||
    icon.includes("terminal") ||
    icon.includes("console")
  ) {
    return "launcher";
  }

  // File-operation signals
  const hasFileOps =
    desc.includes("文件") ||
    desc.includes("批量") ||
    desc.includes("重命名") ||
    desc.includes("转换") ||
    desc.includes("export") ||
    desc.includes("rename") ||
    desc.includes("pdf") ||
    desc.includes("convert") ||
    name.includes("pdf") ||
    name.includes("重命名") ||
    name.includes("批量");

  // AI / knowledge signals
  const hasAI =
    desc.includes("ai") ||
    desc.includes("思考") ||
    desc.includes("生成") ||
    desc.includes("分析") ||
    cat.includes("ai") ||
    cat.includes("产品");

  if (hasFileOps && hasAI) return "hybrid";
  if (hasFileOps) return "file_pipeline";
  return "interactive";
}

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillDefinition[]>([]);
  const [projects, setProjects] = useState<SkillProjectRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  // showSkillList=true → Skill Center (Level 1 or Level 2)
  // showSkillList=false → Project workspace (Level 3)
  const [showSkillList, setShowSkillList] = useState(true);
  const [loading, setLoading] = useState(true);
  const [pickerSkill, setPickerSkill] = useState<SkillDefinition | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("全部");
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [activeTab, setActiveTab] = useState<SkillTab>("recent");
  // null → Level 1 (category hub)
  // SkillRuntimePattern → Level 2 (category workspace for that pattern)
  const [activePatternCategory, setActivePatternCategory] =
    useState<SkillRuntimePattern | null>(null);

  const latestProjectBySkill = useMemo(() => {
    const map = new Map<string, SkillProjectRecord>();
    for (const project of projects) {
      const existing = map.get(project.skillId);
      if (!existing || (project.lastUsedAt ?? "") > (existing.lastUsedAt ?? "")) {
        map.set(project.skillId, project);
      }
    }
    return map;
  }, [projects]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(skills.map((skill) => skill.category).filter(Boolean)));
    return ["全部", ...unique];
  }, [skills]);

  const filteredSkills = useMemo(() => {
    let list = [...skills];

    // Level 2 pattern category filter — applied first
    if (activePatternCategory !== null) {
      list = list.filter(
        (skill) => classifySkillDefinitionPattern(skill) === activePatternCategory,
      );
    }

    // Tab-based filtering
    if (activeTab === "official") {
      list = list.filter((skill) => skill.kind === "built-in");
    } else if (activeTab === "mine") {
      list = list.filter((skill) => skill.kind !== "built-in");
    } else if (activeTab === "favorites") {
      list = list.filter((skill) => favoriteIds.has(skill.id));
    }
    // 'recent' shows all without additional filtering

    // Category filter
    if (activeCategory !== "全部") {
      list = list.filter((skill) => skill.category === activeCategory);
    }

    list = filterAndSortSkills(list, searchQuery);

    // Default sorting: recent-first for 'recent' tab, alphabetical for others
    list.sort((a, b) => {
      if (activeTab === "recent") {
        const aTime = latestProjectBySkill.get(a.id)?.lastUsedAt ?? "";
        const bTime = latestProjectBySkill.get(b.id)?.lastUsedAt ?? "";
        return bTime.localeCompare(aTime) || a.name.localeCompare(b.name, "zh-CN");
      }
      return a.name.localeCompare(b.name, "zh-CN");
    });
    return list;
  }, [
    skills,
    activeCategory,
    searchQuery,
    latestProjectBySkill,
    activeTab,
    favoriteIds,
    activePatternCategory,
  ]);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;
  const currentSkill = activeProject
    ? skills.find((skill) => skill.id === activeProject.skillId) ?? null
    : null;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [skillList, projectList] = await Promise.all([
        window.workspace.skills.list(),
        window.workspace.skillProjects.list(),
      ]);
      setSkills(skillList);
      setProjects(projectList);
    } catch (error) {
      console.error("Failed to load skills page data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function getFormData(project: SkillProjectRecord): SkillFormState {
    try {
      return JSON.parse(project.formData || "{}");
    } catch {
      return {};
    }
  }

  async function reloadProjects() {
    setProjects(await window.workspace.skillProjects.list());
  }

  async function updateFormData(projectId: string, data: SkillFormState) {
    await window.workspace.skillProjects.updateFormData(projectId, JSON.stringify(data));
    await reloadProjects();
  }

  async function handleRenameProject(id: string, label: string) {
    await window.workspace.skillProjects.rename(id, label);
    setProjects((prev) =>
      prev.map((project) => (project.id === id ? { ...project, tabLabel: label } : project)),
    );
  }

  async function handleSaveAiAnalysis(id: string, analysis: string) {
    await window.workspace.skillProjects.saveAiAnalysis(id, analysis);
    await reloadProjects();
  }

  async function handleSaveProject(id: string) {
    await window.workspace.skillProjects.updateLastUsed(id);
    await reloadProjects();
  }

  async function handleCreateNewProject(skill: SkillDefinition) {
    const newProject = await window.workspace.skillProjects.create({
      skillId: skill.id,
      tabLabel: skill.name,
      modeId: "build",
      formData: "{}",
    });
    setProjects((prev) => [...prev, newProject]);
    setActiveProjectId(newProject.id);
    setShowSkillList(false);
  }

  function handleOpenSkill(skill: SkillDefinition) {
    const skillProjects = projects.filter((project) => project.skillId === skill.id);

    if (skillProjects.length === 0) {
      void handleCreateNewProject(skill);
      return;
    }

    if (skillProjects.length === 1) {
      setActiveProjectId(skillProjects[0].id);
      setShowSkillList(false);
      return;
    }

    setPickerSkill(skill);
  }

  async function handleAddProject() {
    const skill = skills[0];
    if (skill) {
      await handleCreateNewProject(skill);
    }
  }

  async function handleCloseProject(id: string) {
    await window.workspace.skillProjects.delete(id);
    const remaining = projects.filter((project) => project.id !== id);
    setProjects(remaining);

    if (activeProjectId === id) {
      setActiveProjectId(remaining[0]?.id ?? null);
      setShowSkillList(remaining.length === 0);
    }
  }

  function handleToggleFavorite(skill: SkillDefinition) {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(skill.id)) {
        next.delete(skill.id);
      } else {
        next.add(skill.id);
      }
      return next;
    });
  }

  function handleRemoveSkill(skill: SkillDefinition) {
    setSkills((prev) => prev.filter((s) => s.id !== skill.id));
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      next.delete(skill.id);
      return next;
    });
  }

  function handleCreateSkill() {
    alert("Skill 创建功能即将提供");
  }

  function handleCategoryChange(value: string) {
    if (value === "manage") {
      setShowCategoryManager(true);
      return;
    }
    setActiveCategory(value);
  }

  function closeCategoryManager() {
    setShowCategoryManager(false);
  }

  // ── Level 1: Category Hub (default Skill Center view) ──────────────────
  if (showSkillList && activePatternCategory === null) {
    return (
      <WodenPageShell
        header={
          <WodenPageHeader
            icon={<Lightbulb size={15} />}
            title="技能中心"
            subtitle={`共 ${skills.length} 项`}
          />
        }
      >
        <SkillPatternCategoryHub
          skills={skills}
          loading={loading}
          classifyPattern={classifySkillDefinitionPattern}
          onSelectCategory={setActivePatternCategory}
          onOpenSkill={handleOpenSkill}
          onCreateSkill={handleCreateSkill}
        />

        {pickerSkill && (
          <SkillProjectPicker
            skillId={pickerSkill.id}
            skillName={pickerSkill.name}
            projects={projects}
            onSelectProject={(project) => {
              setActiveProjectId(project.id);
              setShowSkillList(false);
              setPickerSkill(null);
            }}
            onNewProject={() => {
              const skill = pickerSkill;
              setPickerSkill(null);
              void handleCreateNewProject(skill);
            }}
            onClose={() => setPickerSkill(null)}
          />
        )}

        {showCategoryManager && (
          <CategoryManagementPanel
            categories={categories}
            onClose={closeCategoryManager}
          />
        )}
      </WodenPageShell>
    );
  }

  // ── Level 2: Category Workspace (filtered skill list) ──────────────────
  if (showSkillList && activePatternCategory !== null) {
    const categoryLabel = PATTERN_CATEGORY_LABELS[activePatternCategory];

    return (
      <WodenPageShell
        header={
          <WodenPageHeader
            icon={<Lightbulb size={15} />}
            title="技能中心"
            subtitle={categoryLabel}
          />
        }
      >
        <div className="px-6 py-5">
          <div className="mx-auto max-w-5xl">
            {/* ── Back to hub + category name ── */}
            <div className="mb-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActivePatternCategory(null);
                  setSearchQuery("");
                  setActiveCategory("全部");
                  setActiveTab("recent");
                }}
                aria-label="返回技能中心"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
              >
                <ArrowLeft size={13} />
                技能中心
              </button>
              <span className="text-sm font-semibold text-zinc-800">{categoryLabel}</span>
            </div>

            {/* ── Compact toolbar ── */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {/* Search */}
              <div className="relative min-w-[180px] w-full max-w-[420px] sm:max-w-[360px]">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索 Skill..."
                  aria-label="搜索 Skill"
                  className="h-8 w-full rounded-lg border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Quick filter tabs */}
              <div className="flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
                {TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      activeTab === tab
                        ? "bg-white text-zinc-900 shadow-sm"
                        : "text-zinc-500 hover:text-zinc-800",
                    )}
                  >
                    {TAB_LABELS[tab]}
                  </button>
                ))}
              </div>

              {/* Category dropdown + New Skill */}
              <div className="flex items-center gap-2">
                <label className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-600">
                  <span>分类</span>
                  <select
                    value={activeCategory}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="bg-transparent text-xs text-zinc-700 outline-none"
                    aria-label="分类"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                    <option value="manage">管理分类</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleCreateSkill}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                >
                  <Plus size={13} />
                  + 新建 Skill
                </button>
              </div>
            </div>

            {/* ── Skill list ── */}
            {loading ? (
              <WodenEmptyState title="正在加载 Skill..." small />
            ) : filteredSkills.length === 0 ? (
              <WodenEmptyState
                title="没有匹配的 Skill"
                description="换一个关键词试试，或调整分类和筛选条件。"
                icon={<Lightbulb size={20} />}
              />
            ) : (
              <div className="max-w-4xl space-y-2.5">
                {filteredSkills.map((skill) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    project={latestProjectBySkill.get(skill.id) ?? null}
                    onOpen={handleOpenSkill}
                    isFavorite={favoriteIds.has(skill.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onRemove={handleRemoveSkill}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {pickerSkill && (
          <SkillProjectPicker
            skillId={pickerSkill.id}
            skillName={pickerSkill.name}
            projects={projects}
            onSelectProject={(project) => {
              setActiveProjectId(project.id);
              setShowSkillList(false);
              setPickerSkill(null);
            }}
            onNewProject={() => {
              const skill = pickerSkill;
              setPickerSkill(null);
              void handleCreateNewProject(skill);
            }}
            onClose={() => setPickerSkill(null)}
          />
        )}

        {showCategoryManager && (
          <CategoryManagementPanel
            categories={categories}
            onClose={closeCategoryManager}
          />
        )}
      </WodenPageShell>
    );
  }

  // ── Level 3: Project workspace ─────────────────────────────────────────
  return (
    <div className="flex h-full flex-col">
      <SkillTabBar
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setShowSkillList(false);
        }}
        onShowSkillList={() => {
          setShowSkillList(true);
          setActiveProjectId(null);
        }}
        onAddProject={() => void handleAddProject()}
        onCloseProject={(id) => void handleCloseProject(id)}
        onRenameProject={(id, label) => void handleRenameProject(id, label)}
      />
      <div className="flex-1 overflow-hidden">
        {currentSkill && activeProject ? (
          <SkillTabContentViewer
            key={activeProject.id}
            skill={currentSkill}
            project={activeProject}
            modeId={activeProject.modeId}
            formData={getFormData(activeProject)}
            onFormChange={(data) => void updateFormData(activeProject.id, data)}
            onProjectRename={(label) => void handleRenameProject(activeProject.id, label)}
            onSave={() => void handleSaveProject(activeProject.id)}
            onSaveAiAnalysis={(analysis) =>
              void handleSaveAiAnalysis(activeProject.id, analysis)
            }
            onBackToList={() => {
              setShowSkillList(true);
              setActiveProjectId(null);
            }}
          />
        ) : (
          <WodenEmptyState title="Skill 不可用" small />
        )}
      </div>
    </div>
  );
}
