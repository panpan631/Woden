import React from "react";
import { Clock, FolderOpen, Plus } from "lucide-react";
import type { SkillProjectRecord } from "../../../shared/skills/types";
import { Button } from "../ui/button";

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

  const sorted = [...skillProjects].sort((a, b) => {
    const aTime = a.lastUsedAt || a.createdAt;
    const bTime = b.lastUsedAt || b.createdAt;
    return bTime.localeCompare(aTime);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20"
      onClick={onClose}
    >
      <div
        className="mx-4 w-[420px] rounded-xl border border-zinc-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-zinc-950">选择工作区</h3>
            <p className="mt-0.5 truncate text-[11px] text-zinc-500">{skillName}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="ml-2">
            取消
          </Button>
        </div>

        <div className="max-h-[320px] overflow-y-auto px-4 py-3">
          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-sm text-zinc-500">
              <FolderOpen size={28} className="mb-2 opacity-40" />
              <p>暂无历史工作区</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {sorted.map((project) => (
                <button
                  key={project.id}
                  onClick={() => onSelectProject(project)}
                  className="flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition-all hover:border-zinc-200 hover:bg-zinc-50"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-500">
                    <FolderOpen size={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-zinc-900">
                      {project.tabLabel}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <Clock size={10} className="shrink-0 text-zinc-400" />
                      <span className="truncate text-[10px] text-zinc-400">
                        {formatDate(project.lastUsedAt || project.createdAt)}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-zinc-200 px-4 py-3">
          <Button variant="primary" size="md" onClick={onNewProject} className="w-full">
            <Plus size={13} />
            新建项目
          </Button>
        </div>
      </div>
    </div>
  );
}
