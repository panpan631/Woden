import React, { useEffect, useRef, useState } from "react";
import type { SkillDefinition, FormStep, SkillField } from "../../../shared/skills/types";
import { SkillFormRenderer } from "./SkillFormRenderer";
import { pmThinkingSkill } from "../../../shared/skills/builtins/pmThinking";

type ContentView = "iframe" | "form" | "error" | "loading";

interface SkillTabContentViewerProps {
  skill: SkillDefinition;
  modeId: string;
  formData: Record<string, string>;
  onFormChange: (data: Record<string, string>) => void;
}

/**
 * Renders the content for a single skill tab.
 * Built-in "textbook" skills (kind = "built-in") with an entryFile use an iframe.
 * Form-based skills use the SkillFormRenderer with configurable steps.
 */
export function SkillTabContentViewer({
  skill,
  modeId,
  formData,
  onFormChange,
}: SkillTabContentViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [entryPath, setEntryPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ContentView>("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // If the skill has an entryFile, try to load the iframe path
        if (skill.entryFile) {
          const path = await window.workspace.skills.getEntryPath(skill.id);
          if (!cancelled) {
            if (path) {
              setEntryPath(path);
              setView("iframe");
            } else {
              // No entry path available - fall back to form view
              setView("form");
            }
          }
        } else {
          // No entryFile means this is a form-based skill
          if (!cancelled) setView("form");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "无法加载技能内容");
          setView("error");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [skill.id, skill.entryFile]);

  if (view === "loading") {
    return (
      <div className="flex items-center justify-center h-full text-sm text-gray-400">
        加载中...
      </div>
    );
  }

  if (view === "error") {
    return (
      <div className="flex items-center justify-center h-full text-sm text-red-500 p-4">
        {error}
      </div>
    );
  }

  if (view === "iframe" && entryPath) {
    return (
      <iframe
        ref={iframeRef}
        src={entryPath}
        className="w-full h-full border-none"
        title={skill.name}
      />
    );
  }

  // Fall back to form view: look up steps from the skill's built-in config
  return <SkillFormRendererBridge skill={skill} modeId={modeId} formData={formData} onFormChange={onFormChange} />;
}

// ── Bridge to load form config from skill builtins ───────────────────────────

interface BridgeProps {
  skill: SkillDefinition;
  modeId: string;
  formData: Record<string, string>;
  onFormChange: (data: Record<string, string>) => void;
}

interface BuiltinSkillConfig {
  modes: Array<{
    id: string;
    formSteps: FormStep[];
  }>;
}

const BUILTIN_CONFIGS: Record<string, BuiltinSkillConfig> = {
  pm_thinking: pmThinkingSkill as unknown as BuiltinSkillConfig,
};

function SkillFormRendererBridge({ skill, modeId, formData, onFormChange }: BridgeProps) {
  const [steps, setSteps] = useState<FormStep[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    
    const config = BUILTIN_CONFIGS[skill.id];
    console.log(`[SkillFormRendererBridge] Looking up skill.id="${skill.id}", found config:`, config ? 'yes' : 'no');
    
    if (config?.modes) {
      const mode = config.modes.find((m) => m.id === modeId);
      if (mode?.formSteps) {
        if (!cancelled) {
          setSteps(mode.formSteps);
          console.log(`[SkillFormRendererBridge] Loaded ${mode.formSteps.length} steps for mode="${modeId}"`);
        }
      } else {
        console.warn(`[SkillFormRendererBridge] Mode "${modeId}" not found or has no formSteps. Available modes:`, config.modes.map(m => m.id));
        if (!cancelled) setLoadError(`模式 "${modeId}" 配置不可用`);
      }
    } else {
      console.warn(`[SkillFormRendererBridge] No config found for skill "${skill.id}"`);
      if (!cancelled) setLoadError(`技能 "${skill.name}" 未找到表单配置`);
    }
    
    return () => { cancelled = true; };
  }, [skill.id, modeId]);

  if (loadError) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-red-400 p-4">
        {loadError}
      </div>
    );
  }

  if (steps.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-gray-400">
        该技能暂无可用的表单配置
      </div>
    );
  }

  return (
    <SkillFormRenderer
      steps={steps}
      formData={formData}
      onFormChange={onFormChange}
    />
  );
}
