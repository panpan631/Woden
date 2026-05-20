import React from "react";
import { Layers } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";

interface SkillCardProps {
  skill: SkillDefinition;
  onOpen: (skill: SkillDefinition) => void;
}

export function SkillCard({ skill, onOpen }: SkillCardProps) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer bg-white"
         onClick={() => onOpen(skill)}>
      {/* Icon */}
      <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-lg bg-blue-50">
        <Layers size={20} color="#6b7280" />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-gray-900 truncate">{skill.name}</h3>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">
            {skill.category}
          </span>
        </div>
        <p className="text-xs text-gray-500 mt-0.5 truncate">{skill.description}</p>
      </div>

      {/* Action */}
      <button
        className="flex-shrink-0 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors"
        onClick={(e) => {
          e.stopPropagation();
          onOpen(skill);
        }}
      >
        打开
      </button>
    </div>
  );
}
