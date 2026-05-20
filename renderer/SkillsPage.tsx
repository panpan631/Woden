import React, { useEffect, useState } from "react";
import type { SkillDefinition } from "../shared/skills/types";
import { SkillCard } from "./components/skills/SkillCard";
import { SkillViewer } from "./components/skills/SkillViewer";

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillDefinition[]>([]);
  const [activeSkill, setActiveSkill] = useState<SkillDefinition | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await window.workspace.skills.list();
        if (!cancelled) setSkills(list);
      } catch (err) {
        console.error("Failed to load skills:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // If a skill is selected, show its viewer
  if (activeSkill) {
    return <SkillViewer skill={activeSkill} onBack={() => setActiveSkill(null)} />;
  }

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
                onOpen={setActiveSkill}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
