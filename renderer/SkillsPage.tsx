import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Lightbulb, Plus, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import type { HubSkillDefinition, SkillCategory, SkillDefinition, SkillProjectRecord } from "../shared/skills/types";
import { Button } from "./components/ui/button";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillProjectPicker } from "./components/skills/SkillProjectPicker";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";
import { SkillHubDetail } from "./components/skills/SkillHubDetail";
import type { SkillFormState } from "./components/skills/skillPromptBuilder";
import { builtInSkills } from "../shared/skills/builtins";

type SkillListView = "my" | "hub";

// ── Category Popup ────────────────────────────────────────────────────────

function CategoryPopup({
  skill,
  categories,
  onSelect,
  onClose,
}: {
  skill: SkillDefinition;
  categories: SkillCategory[];
  onSelect: (skill: SkillDefinition, category: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  const currentCategory = skill.category || "未分类";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/35 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={ref}
        className="relative w-[min(280px,calc(100vw-32px))] rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 shadow-lg"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">选择分类</h3>
          <button
            onClick={onClose}
            className="rounded p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {["未分类", ...categories.map((c) => c.name)].map((cat) => (
            <button
              key={cat}
              onClick={() => onSelect(skill, cat)}
              className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                currentCategory === cat
                  ? "bg-[var(--sidebar-active)] text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillDefinition[]>([]);
  const [projects, setProjects] = useState<SkillProjectRecord[]>([]);
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [showSkillList, setShowSkillList] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("全部");
  const [pickerSkill, setPickerSkill] = useState<SkillDefinition | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);

  // ── Rename Skill Dialog state ──────────────────────────────────────────
  const [renameSkill, setRenameSkill] = useState<SkillDefinition | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // ── Hub built-in skills state ──────────────────────────────────────────
  const [skillListView, setSkillListView] = useState<SkillListView>("my");
  const [hubSkills] = useState<HubSkillDefinition[]>(() => builtInSkills);
  const [selectedHubSkillId, setSelectedHubSkillId] = useState<string | null>(null);
  const [hiddenOfficialSkillIds, setHiddenOfficialSkillIds] = useState<Set<string>>(new Set());

  // ── Category popup state ──────────────────────────────────────────────
  const [categoryTargetSkill, setCategoryTargetSkill] = useState<SkillDefinition | null>(null);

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

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;
  const currentSkill = activeProject ? skills.find((skill) => skill.id === activeProject.skillId) ?? null : null;

  const filteredSkills = useMemo(() => {
    if (selectedCategory === "全部") return skills;
    return skills.filter((skill) => skill.category === selectedCategory);
  }, [selectedCategory, skills]);

  const visibleHubSkills = useMemo(() => {
    return hubSkills.filter((h) => !hiddenOfficialSkillIds.has(h.id));
  }, [hubSkills, hiddenOfficialSkillIds]);

  const filteredHubSkills = useMemo(() => {
    if (selectedCategory === "全部") return visibleHubSkills;
    return visibleHubSkills.filter((h) => h.category === selectedCategory);
  }, [selectedCategory, visibleHubSkills]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [skillList, projectList, categoryList, hiddenIds] = await Promise.all([
        window.workspace.skills.list(),
        window.workspace.skillProjects.list(),
        window.workspace.skillCategories?.list?.() ?? Promise.resolve([]),
        window.workspace.skills.listHiddenIds?.() ?? Promise.resolve([]),
      ]);
      setSkills(skillList);
      setProjects(projectList);
      setCategories(categoryList);
      setHiddenOfficialSkillIds(new Set(hiddenIds));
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
    setProjects((prev) => prev.map((project) => (project.id === id ? { ...project, tabLabel: label } : project)));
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
    if (skillProjects.length > 0) {
      setPickerSkill(skill);
      return;
    }
    void handleCreateNewProject(skill);
  }

  function openRenameDialog(skill: SkillDefinition) {
    setRenameSkill(skill);
    setRenameValue(skill.name);
    setIsRenameDialogOpen(true);
    setTimeout(() => renameInputRef.current?.focus(), 50);
  }

  async function confirmRename() {
    if (!renameSkill) return;
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed.length > 100) return;
    if (trimmed === renameSkill.name) {
      setIsRenameDialogOpen(false);
      setRenameSkill(null);
      return;
    }
    try {
      const updated = await window.workspace.skills.rename(renameSkill.id, trimmed);
      if (updated) {
        setSkills((prev) => prev.map((s) => (s.id === renameSkill.id ? updated : s)));
      }
    } catch (err) {
      console.error("Rename failed:", err);
    }
    setIsRenameDialogOpen(false);
    setRenameSkill(null);
  }

  async function handleRenameSkill(skill: SkillDefinition) {
    openRenameDialog(skill);
  }

  async function handleExportSkill(skill: SkillDefinition) {
    const result = await window.workspace.skills.export(skill.id);
    if (result) {
      alert("技能已导出到：" + result);
    }
  }

  // ── Delete custom skill ─────────────────────────────────────────────────
  async function handleDeleteSkill(skill: SkillDefinition) {
    if (skill.kind === "built-in") return;
    const confirmed = window.confirm(`确认删除技能「${skill.name}」吗？此操作不可撤销。`);
    if (!confirmed) return;
    try {
      await window.workspace.skills.delete(skill.id);
      setSkills((prev) => prev.filter((s) => s.id !== skill.id));
      // Also remove related projects from local state
      setProjects((prev) => prev.filter((p) => p.skillId !== skill.id));
    } catch (err) {
      console.error("Delete skill failed:", err);
    }
  }

  // ── Category for custom skills ─────────────────────────────────────────
  function handleCategorySkill(skill: SkillDefinition) {
    setCategoryTargetSkill(skill);
  }

  async function handleCategorySelect(skill: SkillDefinition, category: string) {
    setCategoryTargetSkill(null);
    try {
      await window.workspace.skills.setCategory(skill.id, category);
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? { ...s, category } : s)));
    } catch (err) {
      console.error("Set category failed:", err);
    }
  }

  // ── Hide built-in/official skill ───────────────────────────────────────
  async function handleHideOfficialSkill(skill: SkillDefinition) {
    try {
      await window.workspace.skills.hide(skill.id);
      setHiddenOfficialSkillIds((prev) => {
        const next = new Set(prev);
        next.add(skill.id);
        return next;
      });
    } catch (err) {
      console.error("Hide official skill failed:", err);
    }
  }

  async function handleAddProject() {
    const skill = skills[0];
    if (skill) await handleCreateNewProject(skill);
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

  async function saveNewCategory() {
    const name = categoryDraft.trim();
    if (name) {
      await window.workspace.skillCategories.create(name);
      setSelectedCategory(name);
      setCategories(await window.workspace.skillCategories.list());
    }
    setAddingCategory(false);
    setCategoryDraft("");
  }

  async function saveRenamedCategory(category: SkillCategory) {
    const name = categoryDraft.trim();
    if (name) {
      await window.workspace.skillCategories.rename(category.id, name);
      setSelectedCategory(name);
      setCategories(await window.workspace.skillCategories.list());
    }
    setEditingCategoryId(null);
    setCategoryDraft("");
  }

  async function deleteCategory(category: SkillCategory) {
    const skillsInCategory = skills.filter((s) => s.category === category.name || s.category === category.id);
    if (skillsInCategory.length > 0) {
      if (!window.confirm(`分类「${category.name}」下有 ${skillsInCategory.length} 个技能，删除后这些技能将变为未分类。确认删除吗？`)) return;
    } else {
      if (!window.confirm(`确认删除分类「${category.name}」吗？`)) return;
    }
    await window.workspace.skillCategories.delete(category.id);
    if (selectedCategory === category.name) setSelectedCategory("全部");
    const [updatedCategories, updatedSkills] = await Promise.all([
      window.workspace.skillCategories.list(),
      window.workspace.skills.list(),
    ]);
    setCategories(updatedCategories);
    setSkills(updatedSkills);
  }

  // ── Rename Skill Dialog JSX ────────────────────────────────────────
  const renameDialog = (
    <Dialog.Root open={isRenameDialogOpen} onOpenChange={(open) => { if (!open) { setIsRenameDialogOpen(false); setRenameSkill(null); } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-zinc-950/35 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(380px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-white p-5 shadow-lg outline-none" style={{ borderColor: "var(--content-border)" }}>
          <Dialog.Title className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            重命名 Skill
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            请输入新的技能名称
          </Dialog.Description>
          <div className="mt-3">
            <input
              ref={renameInputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void confirmRename();
                if (e.key === "Escape") { setIsRenameDialogOpen(false); setRenameSkill(null); }
              }}
              className="h-9 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
              placeholder="技能名称"
              maxLength={100}
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" size="sm">取消</Button>
            </Dialog.Close>
            <Button
              variant="primary"
              size="sm"
              disabled={!renameValue.trim() || renameValue.trim().length > 100}
              onClick={() => void confirmRename()}
            >
              确认
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );

  // ── Hub skill detail view ───────────────────────────────────────────
  const selectedHubSkill = hubSkills.find((h) => h.id === selectedHubSkillId) ?? null;

  // ── Save skill result to Workspace conversation ──────────────────────
  const handleSaveResultToConversation = useCallback(
    async (skillName: string, content: string) => {
      try {
        const conv = await window.workspace.aiConversation.create(
          null,
          `${skillName} — 结果`,
          "deepseek-chat",
        );
        await window.workspace.aiConversation.addMessage(conv.id, "user", `使用「${skillName}」生成了以下结果：\n\n${content}`);
      } catch (err) {
        console.warn("Failed to save skill result to conversation:", err);
        throw err;
      }
    },
    [],
  );

  // ── Save skill result to Knowledge Vault ─────────────────────────────
  const handleSaveResultToVault = useCallback(
    async (skillName: string, category: string, content: string, inputSummary: string) => {
      try {
        const now = new Date().toISOString();
        const body = `# ${skillName} — 执行结果\n\n**类别**: ${category}\n**生成时间**: ${now}\n**输入**: ${inputSummary}\n\n---\n\n${content}`;
        await window.workspace.vaultCreate({
          title: `${skillName} — ${now.slice(0, 10)}`,
          type: "note" as const,
          pathOrUrl: "",
          tags: ["skill-result", skillName],
          extractedText: body,
          sourcePath: undefined,
        });
      } catch (err) {
        console.warn("Failed to save skill result to vault:", err);
        throw err;
      }
    },
    [],
  );

  if (selectedHubSkill) {
    return (
      <SkillHubDetail
        skillId={selectedHubSkill.id}
        onBack={() => setSelectedHubSkillId(null)}
        onSaveResult={(skillName, content) => {
          void handleSaveResultToConversation(skillName, content);
        }}
        onSaveToVault={(skillName, category, content, inputSummary) => {
          void handleSaveResultToVault(skillName, category, content, inputSummary);
        }}
      />
    );
  }

  // ── Skill List View ─────────────────────────────────────────────────
  if (showSkillList) {
    const visibleHubCount = visibleHubSkills.length;

    return (
      <>
        <div className="flex h-full flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
                <Lightbulb size={15} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">技能中心</h2>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  共 {skillListView === "my" ? skills.length : visibleHubCount} 项
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={() => alert("即将推出")}>
              <Plus size={13} />
              新增技能
            </Button>
          </div>

          {/* View toggle: 我的技能 / 内置技能 */}
          <div className="flex shrink-0 items-center gap-1 border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-2">
            <button
              onClick={() => { setSkillListView("my"); setSelectedCategory("全部"); }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                skillListView === "my"
                  ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)]"
              }`}
            >
              我的技能
            </button>
            <button
              onClick={() => { setSkillListView("hub"); setSelectedCategory("全部"); }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                skillListView === "hub"
                  ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)]"
              }`}
            >
              内置技能
            </button>
          </div>

          {/* Category filter bar (only for hub view currently) */}
          {skillListView === "hub" && (
            <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-1.5">
              {["全部", "PM", "Writing", "Research", "Coding", "Marketing"].map((name) => (
                <button
                  key={name}
                  onClick={() => setSelectedCategory(name)}
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selectedCategory === name
                      ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                      : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}

          {skillListView === "my" && (
            <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-3">
              {["全部", ...categories.map((category) => category.name)].map((name) => {
                const category = categories.find((item) => item.name === name);
                const isEditing = category && editingCategoryId === category.id;
                const isAllFilter = name === "全部";
                return (
                  <div key={category?.id ?? name} className="group flex items-center gap-1">
                    {isEditing ? (
                      <input
                        value={categoryDraft}
                        onChange={(event) => setCategoryDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") void saveRenamedCategory(category);
                          if (event.key === "Escape") setEditingCategoryId(null);
                        }}
                        onBlur={() => void saveRenamedCategory(category)}
                        className="h-7 w-24 rounded-full border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs outline-none"
                        autoFocus
                      />
                    ) : (
                      <button
                        onClick={() => setSelectedCategory(name)}
                        className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                          selectedCategory === name
                            ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                            : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
                        }`}
                      >
                        {name}
                      </button>
                    )}
                    {category && !isAllFilter && !isEditing && (
                      <div className="hidden items-center gap-0.5 group-hover:flex">
                        <button className="rounded-full px-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)]" title="重命名" onClick={() => { setEditingCategoryId(category.id); setCategoryDraft(category.name); }}>
                          ✏️
                        </button>
                        <button className="rounded-full px-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)]" title="删除" onClick={() => void deleteCategory(category)}>
                          🗑️
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {addingCategory ? (
                <input
                  value={categoryDraft}
                  onChange={(event) => setCategoryDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void saveNewCategory();
                    if (event.key === "Escape") setAddingCategory(false);
                  }}
                  onBlur={() => void saveNewCategory()}
                  className="h-7 w-28 rounded-full border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-xs outline-none"
                  autoFocus
                />
              ) : (
                <button className="whitespace-nowrap rounded-full bg-[var(--sidebar-hover)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]" onClick={() => { setAddingCategory(true); setCategoryDraft(""); }}>
                  + 新增分类
                </button>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-6">
            {/* ── My Skills View ── */}
            {skillListView === "my" && (
              loading ? (
                <div className="flex h-32 items-center justify-center text-sm text-[var(--text-secondary)]">加载中...</div>
              ) : filteredSkills.length === 0 ? (
                <div className="flex h-32 flex-col items-center justify-center text-sm text-[var(--text-secondary)]">
                  {skills.length === 0 ? <p>暂无已安装的技能</p> : <p>该分类下暂无技能</p>}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredSkills.map((skill) => (
                    <SkillCard
                      key={skill.id}
                      skill={skill}
                      project={latestProjectBySkill.get(skill.id) ?? null}
                      onOpen={handleOpenSkill}
                      onRename={handleRenameSkill}
                      onExport={handleExportSkill}
                      onDelete={handleDeleteSkill}
                      onCategory={handleCategorySkill}
                    />
                  ))}
                </div>
              )
            )}

            {/* ── Hub Built-in Skills View ── */}
            {skillListView === "hub" && (
              filteredHubSkills.length === 0 ? (
                <div className="flex h-32 flex-col items-center justify-center text-sm text-[var(--text-secondary)]">
                  <p>该分类下暂无内置技能</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredHubSkills.map((hub) => (
                    <SkillCard
                      key={hub.id}
                      skill={{ ...hub, kind: "built-in" } as SkillDefinition}
                      project={null}
                      onOpen={() => setSelectedHubSkillId(hub.id)}
                      onHide={handleHideOfficialSkill}
                      variant="built-in"
                    />
                  ))}
                </div>
              )
            )}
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
        </div>
        {renameDialog}
        {categoryTargetSkill && (
          <CategoryPopup
            skill={categoryTargetSkill}
            categories={categories}
            onSelect={(skill, category) => void handleCategorySelect(skill, category)}
            onClose={() => setCategoryTargetSkill(null)}
          />
        )}
      </>
    );
  }

  // ── Tab View ────────────────────────────────────────────────────────
  return (
    <>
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
              onSaveAiAnalysis={(analysis) => void handleSaveAiAnalysis(activeProject.id, analysis)}
              onBackToList={() => {
                setShowSkillList(true);
                setActiveProjectId(null);
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[var(--text-secondary)]">技能不可用</div>
          )}
        </div>
      </div>
      {renameDialog}
      {categoryTargetSkill && (
        <CategoryPopup
          skill={categoryTargetSkill}
          categories={categories}
          onSelect={(skill, category) => void handleCategorySelect(skill, category)}
          onClose={() => setCategoryTargetSkill(null)}
        />
      )}
    </>
  );
}