import React, { useEffect, useState } from "react";
import { FolderOpen, Plus, Clock, Star } from "lucide-react";
import type { SkillProjectRecord } from "../../../shared/skills/types";

interface SkillProjectPickerProps {
  skillId: string;
  skillName: string;
  projects: SkillProjectRecord[];
  onSelectProject: (project: SkillProjectRecord) => void;
  onNewProject: () => void;
  onClose: () => void;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function SkillProjectPicker({
  skillId,
  skillName,
  projects,
  onSelectProject,
  onNewProject,
  onClose,
}: SkillProjectPickerProps) {
  const skillProjects = projects.filter((p) => p.skillId === skillId);

  // Sort by lastUsedAt descending, then createdAt descending
  const sorted = [...skillProjects].sort((a, b) => {
    const aTime = a.lastUsedAt || a.createdAt;
    const bTime = b.lastUsedAt || b.createdAt;
    return bTime.localeCompare(aTime);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-xl w-[480px] max-h-[540px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              打开技能项目
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              {skillName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-1 rounded hover:bg-[var(--sidebar-hover)]"
          >
            取消
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-sm text-[var(--text-secondary)]">
              <FolderOpen size={32} className="mb-2 opacity-40" />
              <p>暂无历史项目</p>
            </div>
          ) : (
            <div className="space-y-2">
              {sorted.map((project) => (
                <button
                  key={project.id}
                  onClick={() => onSelectProject(project)}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg border border-gray-100 hover:border-gray-200 hover:bg-[var(--sidebar-hover)] transition-colors text-left"
                >
                  <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-md bg-[var(--sidebar-active)]">
                    <FolderOpen size={14} className="text-[var(--text-secondary)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {project.tabLabel}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock size={10} className="text-[var(--text-secondary)]" />
                      <span className="text-[10px] text-[var(--text-secondary)]">
                        {formatDate(project.lastUsedAt || project.createdAt)}
                      </span>
                      {project.completedAt && (
                        <span className="text-[10px] text-amber-600 flex items-center gap-0.5">
                          <Star size={9} />
                          已有分析
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onNewProject}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[var(--text-primary)] text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            <Plus size={13} />
            新建项目
          </button>
        </div>
      </div>
    </div>
  );
}
