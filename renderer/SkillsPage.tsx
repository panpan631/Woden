import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Ban, Lightbulb, Search } from "lucide-react";
import type { SkillDefinition, SkillProjectRecord, SkillRuntimeStatus } from "../shared/skills/types";
import type { SkillRuntimePattern } from "../shared/skillRuntimePattern";
import { deriveLaunchPanelData } from "../shared/skills/launchTypes";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillPackageImporter } from "./components/skills/SkillPackageImporter";
import { SkillProjectPicker } from "./components/skills/SkillProjectPicker";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";
import { filterAndSortSkills } from "./components/skills/skillSearchMatcher";
import type { SkillFormState } from "./components/skills/skillPromptBuilder";
import {
  SkillPatternCategoryHub,
  PATTERN_CATEGORY_DEFS,
  PATTERN_CATEGORY_LABELS,
} from "./components/skills/SkillPatternCategoryHub";
import { NewSkillWorkspaceV0 } from "./components/skills/NewSkillWorkspaceV0";
import { RuntimeLaunchPanel } from "./components/skills/RuntimeLaunchPanel";
import { RuntimeLaunchConfirmation } from "./components/skills/RuntimeLaunchConfirmation";
import { WodenEmptyState } from "./components/ui/woden-empty-state";
import { WodenPageHeader } from "./components/ui/woden-page-header";
import { WodenPageShell } from "./components/ui/woden-page-shell";

/**
 * Classify a plain SkillDefinition into a SkillRuntimePattern using keyword
 * heuristics on name, description, category, and icon fields.
 *
 * Renderer-only — pure function, no I/O, no IPC.
 */
export function classifySkillDefinitionPattern(skill: SkillDefinition): SkillRuntimePattern {
  const cat = (skill.category ?? "").toLowerCase();
  const desc = (skill.description ?? "").toLowerCase();
  const name = (skill.name ?? "").toLowerCase();
  const icon = (skill.icon ?? "").toLowerCase();

  // ── Category-label fast-path (for AI-generated skills and future drafts) ──
  // When the category field carries a known Chinese pattern label (set by
  // CreateSkillWorkspace for ai-generated drafts), short-circuit classification.
  // ── Validator categories:
  //   ai_workflow, file_processing, runtime_tool, data_table, product_doc
  if (cat === "文件处理" || cat === "file_pipeline") return "file_pipeline";
  if (cat === "file_processing") return "file_pipeline";
  if (cat === "ai 工作流" || cat === "ai_workflow") return "hybrid";
  if (cat === "runtime 工具" || cat === "runtime_tools") return "launcher";
  if (cat === "runtime_tool") return "launcher";
  if (cat === "data_table") return "file_pipeline";
  if (cat === "product_doc") return "file_pipeline";
  // "ai 交互" → falls through to default "interactive" return below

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
  // null → Level 1 (category hub)
  // SkillRuntimePattern → Level 2 (category workspace for that pattern)
  const [activePatternCategory, setActivePatternCategory] =
    useState<SkillRuntimePattern | null>(null);
  // true → Create Skill Workspace (AI capability intake)
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  // Phase Skill-Package-Import-v0: import modal visibility
  const [showImportModal, setShowImportModal] = useState(false);
  // When set, reopens the existing draft Skill workspace (Step 1 reopen).
  const [reopeningDraftSkill, setReopeningDraftSkill] = useState<SkillDefinition | null>(null);
  // ── Phase Required-Tools Detection ──────────────────────────────────────────
  const [toolsLoading, setToolsLoading] = useState(false);
  const [availableTools, setAvailableTools] = useState<string[]>([]);
  // ── End required-tools state ────────────────────────────────────────────────

  // ── Phase Runtime Launch v0 ─────────────────────────────────────────────────
  /** Skill currently being launched (null = no launch panel shown) */
  const [launchSkill, setLaunchSkill] = useState<SkillDefinition | null>(null);
  /** When true, show the confirmation toast */
  const [showLaunchConfirmation, setShowLaunchConfirmation] = useState(false);
  /** Skill name for the confirmation toast */
  const [confirmedSkillName, setConfirmedSkillName] = useState("");
  /** Result/status message for the confirmation toast */
  const [launchConfirmationMessage, setLaunchConfirmationMessage] = useState<string | undefined>();

  /** User clicks "打开" on a ready skill → open Launch Panel */
  const handleLaunchSkill = useCallback((skill: SkillDefinition) => {
    setLaunchSkill(skill);
  }, []);

  /** Close the launch panel without confirming */
  const handleCloseLaunchPanel = useCallback(() => {
    setLaunchSkill(null);
  }, []);

  /** User clicks "确认运行" on the launch panel → execute via Controlled Runtime IPC */
  const handleConfirmLaunch = useCallback(async () => {
    if (!launchSkill) return;

    // UI runtimePattern is a renderer flow pattern.
    // runtimeExecutor is the Controlled Runtime executor ID sent to main/runtime.
    const runtimeExecutor = launchSkill.runtimeExecutor;
    setLaunchSkill(null);

    if (!runtimeExecutor) {
      setConfirmedSkillName(launchSkill.name);
      setLaunchConfirmationMessage("Missing runtimeExecutor. This Skill cannot run through Controlled Runtime.");
      setShowLaunchConfirmation(true);
      return;
    }

    if (!window.workspace?.executeControlledRuntime) {
      setConfirmedSkillName(launchSkill.name);
      setLaunchConfirmationMessage("Controlled Runtime API is unavailable.");
      setShowLaunchConfirmation(true);
      return;
    }

    setConfirmedSkillName(launchSkill.name);
    setLaunchConfirmationMessage("正在执行…");
    setShowLaunchConfirmation(true);

    // Controlled Runtime boundary:
    // RuntimeLaunchPanel confirmation is required before this call.
    // Renderer sends only runtimePattern and declared permissions.
    // Renderer does not execute scripts, subprocesses, or file writes.
    const result = await window.workspace.executeControlledRuntime({
      // UI runtimePattern is a renderer flow pattern.
      // runtimeExecutor is the Controlled Runtime executor ID sent to main/runtime.
      runtimePattern: runtimeExecutor,
      permissions: launchSkill.requiredPermissions ?? [],
      input: {
        skillId: launchSkill.id,
        skillName: launchSkill.name,
      },
    });

    if (result.success) {
      let msg = "Controlled Runtime executed successfully.";
      if (result.output !== undefined) {
        try {
          const preview = JSON.stringify(result.output).slice(0, 200);
          msg += ` Output: ${preview}`;
        } catch {
          // non-serializable output, ignore
        }
      }
      setLaunchConfirmationMessage(msg);
    } else {
      setLaunchConfirmationMessage(
        `Controlled Runtime failed: ${result.error ?? "Unknown error"}`,
      );
    }
  }, [launchSkill]);

  /** Dismiss the confirmation toast */
  const handleDismissConfirmation = useCallback(() => {
    setShowLaunchConfirmation(false);
    setConfirmedSkillName("");
    setLaunchConfirmationMessage(undefined);
  }, []);
  // ── End Runtime Launch v0 state ─────────────────────────────────────────────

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

  /**
   * Level 2 filtered skill list — pattern filter + search only.
   * Sorted recent-first (most recently used project at top).
   * Tab filters and category dropdown are not part of Level 2.
   */
  const filteredSkills = useMemo(() => {
    if (activePatternCategory === null) return [];
    let list = skills.filter(
      (skill) => classifySkillDefinitionPattern(skill) === activePatternCategory,
    );
    list = filterAndSortSkills(list, searchQuery);
    list.sort((a, b) => {
      const aTime = latestProjectBySkill.get(a.id)?.lastUsedAt ?? "";
      const bTime = latestProjectBySkill.get(b.id)?.lastUsedAt ?? "";
      return bTime.localeCompare(aTime) || a.name.localeCompare(b.name, "zh-CN");
    });
    return list;
  }, [skills, searchQuery, latestProjectBySkill, activePatternCategory]);

  /**
   * Compute SkillRuntimeStatus for a SkillDefinition based on available tools.
   *
   * Rules:
   *   - built-in / ai-generated with no requiredTools   → undefined (no badge)
   *   - imported with no requiredTools                   → "unwired"
   *   - All requiredTools available                      → "ready"
   *   - Some requiredTools missing                       → "missing_tools" with missing list
   *   - Blocked by risk restriction                      → "blocked" (currently unused; reserved)
   */
  function computeSkillRuntimeStatus(
    skill: SkillDefinition,
    availTools: string[],
  ): { status: SkillRuntimeStatus; missing: string[] } | undefined {
    // Blocked status — reserved for future validation/risk restriction system
    if ((skill as SkillDefinition & { _runtimeBlocked?: boolean })._runtimeBlocked) {
      return { status: "blocked" as SkillRuntimeStatus, missing: [] };
    }

    const reqTools = (skill as SkillDefinition & { requiredTools?: string[] }).requiredTools;

    // No requiredTools at all
    if (!reqTools || reqTools.length === 0) {
      // Imported skills without requiredTools are "unwired" — not yet configured
      if (skill.kind === "imported") {
        return { status: "unwired" as SkillRuntimeStatus, missing: [] };
      }
      // Built-in or ai-generated skills don't need tools → no badge
      return undefined;
    }

    // Has requiredTools — check availability
    const availSet = new Set(availTools);
    const missing = reqTools.filter((t) => !availSet.has(t.toLowerCase()));

    if (missing.length === 0) {
      return { status: "ready" as SkillRuntimeStatus, missing: [] };
    }

    return { status: "missing_tools" as SkillRuntimeStatus, missing };
  }

  /** Memoized runtime-status map: skillId → { status, missing } */
  const runtimeStatusMap = useMemo(() => {
    const map = new Map<string, { status: SkillRuntimeStatus; missing: string[] } | undefined>();
    for (const skill of skills) {
      map.set(skill.id, computeSkillRuntimeStatus(skill, availableTools));
    }
    return map;
  }, [skills, availableTools]);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;
  const currentSkill = activeProject
    ? skills.find((skill) => skill.id === activeProject.skillId) ?? null
    : null;

  const loadData = useCallback(async () => {
    setLoading(true);
    setToolsLoading(true);
    try {
      const [skillList, projectList, envResult] = await Promise.all([
        window.workspace.skills.list(),
        window.workspace.skillProjects.list(),
        window.workspace.skills.detectEnvironment(),
      ]);
      const imported = skillList.filter(s => s.kind === "imported");
      imported.forEach(s =>
        console.log(
          "[SkillsPage import full]",
          {
            id: s.id,
            name: s.name,
            category: s.category,
            runtimeExecutor: s.runtimeExecutor,
            runtimePattern: s.runtimePattern,
            requiredTools: s.requiredTools,
            requiredPermissions: s.requiredPermissions,
          }
        )
      );
      setSkills(skillList);
      setProjects(projectList);
      setAvailableTools(envResult.available);
    } catch (error) {
      console.error("Failed to load skills page data:", error);
    } finally {
      setLoading(false);
      setToolsLoading(false);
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
    // Step 1: Draft skills reopen in the New Skill workspace with restored content.
    if (skill.id.startsWith("draft_")) {
      setReopeningDraftSkill(skill);
      return;
    }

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

  async function handleRemoveSkill(skill: SkillDefinition) {
    // Call IPC to delete the skill from persistent storage (main = sole authority).
    // For custom skills: deletes from the database.
    // For built-in skills: stores a tombstone ID in hidden_official_skills so the
    // registry loader filters it out on subsequent loads.
    const deleted = await window.workspace.skills.delete(skill.id);
    if (!deleted) return; // deletion failed or was rejected

    // Remove from local state after successful persistence deletion
    setSkills((prev) => prev.filter((s) => s.id !== skill.id));
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      next.delete(skill.id);
      return next;
    });

    // Clean up associated projects from local state
    setProjects((prev) => prev.filter((p) => p.skillId !== skill.id));

    // Clear stale selected detail if the deleted skill had an active project
    if (activeProject?.skillId === skill.id) {
      setActiveProjectId(null);
      setShowSkillList(true);
    }
  }

  function handleCreateSkill() {
    setShowCreateWorkspace(true);
  }

  // ── Reopen draft Skill workspace (Step 1 reopen → Step 2 edit/regenerate/save) ─────
  if (reopeningDraftSkill) {
    const draftInput = reopeningDraftSkill.description ?? "";
    return (
      <NewSkillWorkspaceV0
        reopenDraftUserInput={draftInput}
        reopeningSkill={reopeningDraftSkill}
        onClose={() => setReopeningDraftSkill(null)}
        onDraftConfirmed={(skill: SkillDefinition, _draft) => {
          setSkills((prev) => [...prev, skill]);
        }}
        onDraftUpdated={(updatedSkill: SkillDefinition, _draft) => {
          // Update the existing draft Skill card in the list (no duplicate created)
          setSkills((prev) =>
            prev.map((s) => (s.id === updatedSkill.id ? updatedSkill : s)),
          );
        }}
      />
    );
  }

  // ── Create Skill Workspace (AI capability intake) ──────────────────────
  if (showCreateWorkspace) {
    return (
      <NewSkillWorkspaceV0
        onClose={() => setShowCreateWorkspace(false)}
        onDraftConfirmed={(skill: SkillDefinition, _draft) => {
          setSkills((prev) => [...prev, skill]);
          // Do NOT navigate away — stay in workspace for further actions.
          // Navigation only happens when user clicks 返回/返回技能中心 (onClose).
        }}
      />
    );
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
          onImportSkill={() => setShowImportModal(true)}
        />

        {showImportModal && (
          <SkillPackageImporter
            onImported={() => {
              void loadData();
              setShowImportModal(false);
            }}
            onClose={() => setShowImportModal(false)}
          />
        )}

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
      </WodenPageShell>
    );
  }

  // ── Level 2: Focused Category Workspace ────────────────────────────────
  if (showSkillList && activePatternCategory !== null) {
    const categoryLabel = PATTERN_CATEGORY_LABELS[activePatternCategory];
    const categoryDef = PATTERN_CATEGORY_DEFS.find((d) => d.pattern === activePatternCategory);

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
            {/* ── Back navigation ── */}
            <div className="mb-4">
              <button
                type="button"
                onClick={() => {
                  setActivePatternCategory(null);
                  setSearchQuery("");
                }}
                aria-label="返回技能中心"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
              >
                <ArrowLeft size={13} />
                技能中心
              </button>
            </div>

            {/* ── Category identity: title + description + count ── */}
            <div className="mb-5">
              <h2 className="text-base font-semibold text-zinc-950">{categoryLabel}</h2>
              {categoryDef && (
                <p className="mt-0.5 text-xs text-zinc-500">{categoryDef.description}</p>
              )}
              <p className="mt-1 text-xs text-zinc-400">{filteredSkills.length} 个 Skill</p>
            </div>

            {/* ── Category-local search ── */}
            <div className="relative mb-5 max-w-md">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
              />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`搜索${categoryLabel} Skill…`}
                aria-label="搜索 Skill"
                className="h-8 w-full rounded-xl border border-zinc-200 bg-white pl-7 pr-3 text-xs text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-200"
              />
            </div>

            {/* ── Skill list ── */}
            {loading ? (
              <WodenEmptyState title="正在加载 Skill..." small />
            ) : filteredSkills.length === 0 ? (
              <WodenEmptyState
                title="没有匹配的 Skill"
                description="换一个关键词试试。"
                icon={<Lightbulb size={20} />}
              />
            ) : (
              <>
              <div className="max-w-4xl space-y-2.5">
                {filteredSkills.map((skill) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    project={latestProjectBySkill.get(skill.id) ?? null}
                    onOpen={handleOpenSkill}
                    onLaunch={handleLaunchSkill}
                    isFavorite={favoriteIds.has(skill.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onRemove={handleRemoveSkill}
                    runtimeStatus={runtimeStatusMap.get(skill.id) ?? undefined}
                  />
                ))}
              </div>

            {/* ── Runtime Launch Panel (modal) ── */}
            {launchSkill && (
              <RuntimeLaunchPanel
                data={deriveLaunchPanelData(launchSkill)}
                onCancel={handleCloseLaunchPanel}
                onConfirm={handleConfirmLaunch}
              />
            )}

            {/* ── Runtime Launch v0 confirmation toast ── */}
            {showLaunchConfirmation && confirmedSkillName && (
              <RuntimeLaunchConfirmation
                skillName={confirmedSkillName}
                message={launchConfirmationMessage}
                onDismiss={handleDismissConfirmation}
              />
            )}
              </>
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