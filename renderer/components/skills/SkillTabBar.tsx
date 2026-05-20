import React from "react";
import { Plus, X, List } from "lucide-react";
import type { SkillProjectRecord } from "../../../shared/skills/types";

interface SkillTabBarProps {
  projects: SkillProjectRecord[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onShowSkillList: () => void;
  onAddProject: () => void;
  onCloseProject: (id: string) => void;
  onRenameProject: (id: string, label: string) => void;
}

export function SkillTabBar({
  projects,
  activeProjectId,
  onSelectProject,
  onShowSkillList,
  onAddProject,
  onCloseProject,
  onRenameProject,
}: SkillTabBarProps) {
  return (
    <div className="flex items-center gap-0.5 px-2 py-1 bg-gray-50 border-b border-gray-200 overflow-x-auto flex-shrink-0">
      {/* Fixed "技能列表" tab (always first, not closable) */}
      <div
        className={`group flex items-center gap-1 px-3 py-1.5 text-xs rounded-t cursor-pointer select-none whitespace-nowrap transition-colors ${
          activeProjectId === null
            ? "bg-white text-gray-900 border border-b-white border-gray-200 -mb-px font-medium"
            : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
        }`}
        onClick={onShowSkillList}
      >
        <List size={12} />
        <span>技能列表</span>
      </div>

      {/* Project tabs */}
      {projects.map((proj) => {
        const isActive = proj.id === activeProjectId;
        return (
          <div
            key={proj.id}
            className={`group flex items-center gap-1 px-3 py-1.5 text-xs rounded-t cursor-pointer select-none whitespace-nowrap transition-colors ${
              isActive
                ? "bg-white text-gray-900 border border-b-white border-gray-200 -mb-px font-medium"
                : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
            }`}
            onClick={() => onSelectProject(proj.id)}
          >
            <span
              contentEditable={isActive}
              suppressContentEditableWarning
              className="outline-none min-w-[2rem]"
              onBlur={(e) => {
                const label = e.currentTarget.textContent?.trim();
                if (label && label !== proj.tabLabel) {
                  onRenameProject(proj.id, label);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  (e.target as HTMLElement).blur();
                }
              }}
            >
              {proj.tabLabel}
            </span>
            <button
              className="ml-1 p-0.5 rounded hover:bg-gray-200 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                onCloseProject(proj.id);
              }}
              title="关闭标签页"
            >
              <X size={10} />
            </button>
          </div>
        );
      })}
      <button
        className="flex items-center gap-1 px-2 py-1.5 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
        onClick={onAddProject}
        title="新建标签页"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
