import React from "react";
import { List, Plus, X } from "lucide-react";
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
    <div className="flex flex-shrink-0 items-center gap-0.5 overflow-x-auto border-b border-zinc-200 bg-zinc-50 px-2 py-1">
      <div
        className={`group flex cursor-pointer select-none items-center gap-1 whitespace-nowrap rounded-t px-3 py-1.5 text-xs transition-colors ${
          activeProjectId === null
            ? "border border-zinc-200 border-b-white -mb-px bg-white font-medium text-zinc-900"
            : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
        }`}
        onClick={onShowSkillList}
      >
        <List size={12} />
        <span>技能列表</span>
      </div>

      {projects.map((proj) => {
        const isActive = proj.id === activeProjectId;
        return (
          <div
            key={proj.id}
            className={`group flex cursor-pointer select-none items-center gap-1 whitespace-nowrap rounded-t px-3 py-1.5 text-xs transition-colors ${
              isActive
                ? "border border-zinc-200 border-b-white -mb-px bg-white font-medium text-zinc-900"
                : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
            }`}
            onClick={() => onSelectProject(proj.id)}
          >
            <span
              contentEditable={isActive}
              suppressContentEditableWarning
              className="min-w-[2rem] outline-none"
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
              className="ml-1 rounded p-0.5 opacity-0 transition-opacity hover:bg-zinc-200 group-hover:opacity-100"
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
        className="flex flex-shrink-0 items-center gap-1 rounded px-2 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
        onClick={onAddProject}
        title="新建当前工作页"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}