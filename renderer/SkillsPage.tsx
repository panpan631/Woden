import React, { useEffect, useState, useCallback, useMemo } from "react";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";
import { SkillProjectPicker } from "./components/skills/SkillProjectPicker";
import { Brain, Plus } from "lucide-react";
import { Button } from "./components/ui/button";

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const CATEGORIES = ["全部", "产品", "运营", "销售", "其他"] as const;
type Category = (typeof CATEGORIES)[number];

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillDefinition[]>([]);
  const [projects, setProjects] = useState<SkillProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [showSkillList, setShowSkillList] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<Category>("全部");
  const [pickerSkill, setPickerSkill] = useState<SkillDefinition | null>(null);

  // Build a map from skillId -> latest project record for usage tracking
  const latestProjectBySkill = useMemo(() => {
    const map = new Map<string, SkillProjectRecord>();
    for (const p of projects) {
      const existing = map.get(p.skillId);
      // Keep the one with the most recent lastUsedAt
      if (!existing || (p.lastUsedAt && existing.lastUsedAt && p.lastUsedAt > existing.lastUsedAt)) {
        map.set(p.skillId, p);
      }
    }
    return map;
  }, [projects]);

  // Load skills and projects on mount
  const loadData = useCallback(async () => {
    try {
      const [skillList, projectList] = await Promise.all([
        window.workspace.skills.list(),
        window.workspace.skillProjects.list(),
      ]);
      setSkills(skillList);
      setProjects(projectList);
    } catch (err) {
      console.error("Failed to load skills page data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Derive active project from currently selected project ID
  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const currentSkill = activeProject
    ? skills.find((s) => s.id === activeProject.skillId) || null
    : null;

  // Filter skills by category
  const filteredSkills = useMemo(() => {
    if (selectedCategory === "全部") return skills;
    return skills.filter((s) => s.category === selectedCategory);
  }, [skills, selectedCategory]);

  // ── Tab / project operations ──────────────────────────────────────────────

  const getFormData = (project: SkillProjectRecord): Record<string, string> => {
    try {
      return JSON.parse(project.formData || "{}");
    } catch {
      return {};
    }
  };

  const updateFormData = async (projectId: string, data: Record<string, string>) => {
    try {
      await window.workspace.skillProjects.updateFormData(projectId, JSON.stringify(data));
      const projectList = await window.workspace.skillProjects.list();
      setProjects(projectList);
    } catch (err) {
      console.error("Failed to update form data:", err);
    }
  };

  const handleAddProject = async () => {
    const skill = skills[0];
    if (!skill) return;

    try {
      const newProject = await window.workspace.skillProjects.create({
        skillId: skill.id,
        tabLabel: skill.name,
        modeId: "build",
        formData: "{}",
      });
      setProjects((prev) => [...prev, newProject]);
      setActiveProjectId(newProject.id);
      setShowSkillList(false);
    } catch (err) {
      console.error("Failed to create project:", err);
    }
  };

  const handleCloseProject = async (id: string) => {
    if (projects.length <= 1) {
      setActiveProjectId(null);
      setShowSkillList(true);
    }
    try {
      await window.workspace.skillProjects.delete(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (activeProjectId === id) {
        setActiveProjectId(projects.length > 1 ? projects.find((p) => p.id !== id)?.id || null : null);
      }
    } catch (err) {
      console.error("Failed to close project:", err);
    }
  };

  const handleRenameProject = async (id: string, label: string) => {
    try {
      await window.workspace.skillProjects.rename(id, label);
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, tabLabel: label } : p))
      );
    } catch (err) {
      console.error("Failed to rename project:", err);
    }
  };

  const handleOpenSkill = (skill: SkillDefinition) => {
    const skillProjects = projects.filter((p) => p.skillId === skill.id);
    if (skillProjects.length > 0) {
      setPickerSkill(skill);
    } else {
      handleCreateNewProject(skill);
    }
  };

  const handleCreateNewProject = async (skill: SkillDefinition) => {
    try {
      const newProject = await window.workspace.skillProjects.create({
        skillId: skill.id,
        tabLabel: skill.name,
        modeId: "build",
        formData: "{}",
      });
      setProjects((prev) => [...prev, newProject]);
      setActiveProjectId(newProject.id);
      setShowSkillList(false);
    } catch (err) {
      console.error("Failed to create project:", err);
    }
  };

  // ── Skill list view ──────────────────────────────────────────────────────

  if (showSkillList) {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
              <Brain size={15} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">技能中心</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">共 {skills.length} 项</p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => { alert("即将推出"); }}>
            <Plus size={13} />
            新增技能
          </Button>
        </div>

        {/* Category filter bar */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-gray-100 bg-white flex-shrink-0 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? "bg-[var(--text-primary)] text-white"
                  : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Skill cards grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="flex items-center justify-center h-32 text-sm text-[var(--text-secondary)]">
              加载中...
            </div>
          )}

          {!loading && filteredSkills.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 text-sm text-[var(--text-secondary)]">
              {skills.length === 0 ? <p>暂无已安装的技能</p> : <p>该分类下暂无技能</p>}
            </div>
          )}

          {!loading && filteredSkills.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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

        {/* SkillProjectPicker modal */}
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
              handleCreateNewProject(skill);
            }}
            onClose={() => setPickerSkill(null)}
          />
        )}
      </div>
    );
  }

  // ── Skill workspace view (active project with tabs) ──────────────────────

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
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
        onAddProject={handleAddProject}
        onCloseProject={handleCloseProject}
        onRenameProject={handleRenameProject}
      />

      {/* Content area */}
      <div className="flex-1 overflow-hidden">
        {currentSkill && activeProject ? (
          <SkillTabContentViewer
            key={activeProject.id}
            skill={currentSkill}
            modeId={activeProject.modeId}
            formData={getFormData(activeProject)}
            onFormChange={(data) => updateFormData(activeProject.id, data)}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-[var(--text-secondary)]">
            技能不可用
          </div>
        )}
      </div>
    </div>
  );
}
