import React, { useEffect, useState, useCallback } from "react";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillTabBar } from "./components/skills/SkillTabBar";
import { SkillTabContentViewer } from "./components/skills/SkillTabContentViewer";

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillDefinition[]>([]);
  const [projects, setProjects] = useState<SkillProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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

  // ── Tab / project operations ──────────────────────────────────────────────

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;

  const currentSkill = activeProject
    ? skills.find((s) => s.id === activeProject.skillId) || null
    : null;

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
      // Refresh project list
      const projectList = await window.workspace.skillProjects.list();
      setProjects(projectList);
    } catch (err) {
      console.error("Failed to update form data:", err);
    }
  };

  const handleAddProject = async () => {
    // Default to first skill if none active
    const skill = skills[0];
    if (!skill) return;

    // Find build mode in skill config (for form-based skills, use "build")
    const modeId = "build";

    try {
      const newProject = await window.workspace.skillProjects.create({
        skillId: skill.id,
        tabLabel: skill.name,
        modeId,
        formData: "{}",
      });
      setProjects((prev) => [...prev, newProject]);
      setActiveProjectId(newProject.id);
    } catch (err) {
      console.error("Failed to create project:", err);
    }
  };

  const handleCloseProject = async (id: string) => {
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

  const handleOpenSkill = async (skill: SkillDefinition) => {
    // Check if we already have a project for this skill
    const existing = projects.find((p) => p.skillId === skill.id);
    if (existing) {
      setActiveProjectId(existing.id);
      return;
    }
    // Create a new project for this skill
    try {
      const newProject = await window.workspace.skillProjects.create({
        skillId: skill.id,
        tabLabel: skill.name,
        modeId: "build",
        formData: "{}",
      });
      setProjects((prev) => [...prev, newProject]);
      setActiveProjectId(newProject.id);
    } catch (err) {
      console.error("Failed to open skill:", err);
    }
  };

  // ── Skill list view (no active project) ───────────────────────────────────

  if (!activeProject) {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white flex-shrink-0">
          <h1 className="text-lg font-semibold text-gray-900">技能中心</h1>
        </div>

        {/* Skill list */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="flex items-center justify-center h-32 text-sm text-gray-400">
              加载中...
            </div>
          )}

          {!loading && skills.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 text-sm text-gray-400">
              <p>暂无已安装的技能</p>
            </div>
          )}

          {!loading && skills.length > 0 && (
            <div className="grid grid-cols-1 gap-3 max-w-2xl">
              {skills.map((skill) => (
                <SkillCard
                  key={skill.id}
                  skill={skill}
                  onOpen={handleOpenSkill}
                />
              ))}
            </div>
          )}
        </div>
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
        onSelectProject={setActiveProjectId}
        onAddProject={handleAddProject}
        onCloseProject={handleCloseProject}
        onRenameProject={handleRenameProject}
      />

      {/* Content area */}
      <div className="flex-1 overflow-hidden">
        {currentSkill ? (
          <SkillTabContentViewer
            key={activeProject.id}
            skill={currentSkill}
            modeId={activeProject.modeId}
            formData={getFormData(activeProject)}
            onFormChange={(data) => updateFormData(activeProject.id, data)}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-gray-400">
            技能不可用
          </div>
        )}
      </div>
    </div>
  );
}
