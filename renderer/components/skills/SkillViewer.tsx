import React, { useEffect, useRef, useState } from "react";
import type { SkillDefinition } from "../../../shared/skills/types";

interface SkillViewerProps {
  skill: SkillDefinition;
  onBack: () => void;
}

export function SkillViewer({ skill, onBack }: SkillViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [entryPath, setEntryPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const path = await window.workspace.skills.getEntryPath(skill.id);
        if (!cancelled) setEntryPath(path);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "无法加载技能");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [skill.id]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 bg-white flex-shrink-0">
        <button
          className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors"
          onClick={onBack}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          返回技能列表
        </button>
        <div className="flex items-center gap-2">
          <span className="text-lg">{skill.icon}</span>
          <h2 className="text-sm font-medium text-gray-900">{skill.name}</h2>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 relative">
        {error && (
          <div className="flex items-center justify-center h-full text-sm text-red-500 p-4">
            {error}
          </div>
        )}
        {!entryPath && !error && (
          <div className="flex items-center justify-center h-full text-sm text-gray-400">
            加载中...
          </div>
        )}
        {entryPath && !error && (
          <iframe
            ref={iframeRef}
            src={entryPath}
            className="w-full h-full border-none"
            title={skill.name}
            sandbox="allow-scripts allow-same-origin allow-forms"
          />
        )}
      </div>
    </div>
  );
}
