import React from "react";
import type { SkillDefinition } from "../../../shared/skills/types";
import { SkillFormRenderer } from "./SkillFormRenderer";

interface SkillTabContentViewerProps {
  skill: SkillDefinition;
  modeId: string;
  formData: Record<string, string>;
  onFormChange: (data: Record<string, string>) => void;
}

/**
 * Renders the content for a single skill tab.
 * Delegates to SkillFormRenderer for form-based skills.
 */
export function SkillTabContentViewer({
  skill,
  modeId,
  formData,
  onFormChange,
}: SkillTabContentViewerProps) {
  return (
    <SkillFormRenderer
      skill={skill}
      modeId={modeId}
      formData={formData}
      onFormChange={onFormChange}
    />
  );
}
