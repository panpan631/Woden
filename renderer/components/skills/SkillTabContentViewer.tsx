import React from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { SkillFormRenderer } from "./SkillFormRenderer";
import type { SkillFormState } from "./skillPromptBuilder";

interface SkillTabContentViewerProps {
  skill: SkillDefinition;
  project: SkillProjectRecord;
  modeId: string;
  formData: SkillFormState;
  onFormChange: (data: SkillFormState) => void;
  onProjectRename: (label: string) => void;
  onSave: () => void;
  onSaveAiAnalysis: (analysis: string) => void;
  onBackToList: () => void;
}

/**
 * Renders the content for a single skill tab.
 * Delegates to SkillFormRenderer for form-based skills.
 */
export function SkillTabContentViewer({
  skill,
  project,
  modeId,
  formData,
  onFormChange,
  onProjectRename,
  onSave,
  onSaveAiAnalysis,
  onBackToList,
}: SkillTabContentViewerProps) {
  return (
    <SkillFormRenderer
      skill={skill}
      project={project}
      modeId={modeId}
      formData={formData}
      onFormChange={onFormChange}
      onProjectRename={onProjectRename}
      onSave={onSave}
      onSaveAiAnalysis={onSaveAiAnalysis}
      onBackToList={onBackToList}
    />
  );
}
