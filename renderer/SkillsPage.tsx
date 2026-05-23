import { useCallback, useEffect, useMemo, useState } from "react";
import { Lightbulb, Plus } from "lucide-react";
import type { SkillCategory, SkillDefinition, SkillProjectRecord } from "../shared/skills/types";
import { Button } from "./components/ui/button";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillProjectPicker } from "./components/skills/SkillProjectPicker";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";
import type { SkillFormState } from "./components/skills/skillPromptBuilder";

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

  /** Only show categories that currently have visible skills. */
  const visibleCategories = useMemo(() => {
    return categories.filter((cat) => skills.some((s) => s.category === cat.name));
  }, [categories, skills]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [skillList, projectList, categoryList] = await Promise.all([
        window.workspace.skills.list(),
        window.workspace.skillProjects.list(),
        window.workspace.skillCategories?.list?.() ?? Promise.resolve([]),
      ]);
      setSkills(skillList);
      setProjects(projectList);
      setCategories(categoryList);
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

  // ── Skill List View ─────────────────────────────────────────────────
  if (showSkillList) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
              <Lightbulb size={15} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">技能中心</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                共 {skills.length} 项
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => alert("即将推出")}>
            <Plus size={13} />
            新增技能
          </Button>
        </div>

        {/* Category filter bar – only show categories that have skills */}
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-3">
          <button
            onClick={() => setSelectedCategory("全部")}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === "全部"
                ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
            }`}
          >
            全部
          </button>
          {visibleCategories.map((category) => (
            <button
              key={category.name}
              onClick={() => setSelectedCategory(category.name)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === category.name
                  ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                  : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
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
                />
              ))}
            </div>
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
    );
  }

  // ── Tab View ────────────────────────────────────────────────────────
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
  );
}