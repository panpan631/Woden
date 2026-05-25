import { useCallback, useEffect, useMemo, useState } from "react";
import { Lightbulb, Plus } from "lucide-react";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillProjectPicker } from "./components/skills/SkillProjectPicker";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";
import type { SkillFormState } from "./components/skills/skillPromptBuilder";
import { WodenCard } from "./components/ui/woden-card";
import { WodenEmptyState } from "./components/ui/woden-empty-state";
import { WodenPageHeader } from "./components/ui/woden-page-header";
import { WodenPageShell } from "./components/ui/woden-page-shell";

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillDefinition[]>([]);
  const [projects, setProjects] = useState<SkillProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [showSkillList, setShowSkillList] = useState(true);
  const [loading, setLoading] = useState(true);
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

  if (showSkillList) {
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
        <div className="p-6">
          {loading ? (
            <WodenEmptyState title="正在加载 Skill..." small />
          ) : skills.length === 0 ? (
            <WodenEmptyState
              title="暂无 Skill"
              description="安装或添加后会显示在这里。"
              icon={<Lightbulb size={20} />}
            />
          ) : (
            <div className="mx-auto max-w-3xl space-y-3">
              <div className="space-y-2">
                {skills.map((skill) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    project={latestProjectBySkill.get(skill.id) ?? null}
                    onOpen={handleOpenSkill}
                  />
                ))}
              </div>

              <WodenCard
                interactive
                compact
                onClick={() => alert("Skill 创建功能即将提供")}
                className="mt-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-bg)]">
                    <Plus size={15} className="text-[var(--text-secondary)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      + 创建 Skill
                    </h3>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      定义并整理一个新的 Skill
                    </p>
                  </div>
                </div>
              </WodenCard>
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
      </WodenPageShell>
    );
  }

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
          <WodenEmptyState title="Skill 不可用" small />
        )}
      </div>
    </div>
  );
}
