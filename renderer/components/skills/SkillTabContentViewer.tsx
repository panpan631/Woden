import React, { useEffect, useRef, useState } from "react";
import type { SkillDefinition, FormStep } from "../../../shared/skills/types";
import { SkillFormRenderer } from "./SkillFormRenderer";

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

function SkillFormRendererBridge({ skill, modeId, formData, onFormChange }: BridgeProps) {
  const [steps, setSteps] = useState<FormStep[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Dynamically load the skill's builtin config
        const mod = await import(
          /* @vite-ignore */ `../../../shared/skills/builtins/${skill.id}`
        );
        const config: { modes?: Array<{ id: string; formSteps: FormStep[] }> } = mod.default || mod;
        if (config?.modes) {
          const mode = config.modes.find((m) => m.id === modeId);
          if (mode?.formSteps) {
            if (!cancelled) setSteps(mode.formSteps);
          }
        }
      } catch {
        // If no config found, just show empty
      }
    })();
    return () => { cancelled = true; };
  }, [skill.id, modeId]);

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
