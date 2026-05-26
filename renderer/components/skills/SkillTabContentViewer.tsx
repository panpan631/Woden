import React from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { SkillFormRenderer } from "./SkillFormRenderer";
import { SkillHubDetail } from "./SkillHubDetail";
import { MarkdownToWordWorkspace } from "./MarkdownToWordWorkspace";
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
 * Routes pm_thinking to the multi-step form renderer,
 * all other Hub skills to the generic SkillHubDetail.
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
  if (skill.id === "pm_thinking") {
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

  // markdown_to_word — real Runtime v0 workspace (read_only + new_output)
  if (skill.id === "markdown_to_word") {
    return (
      <MarkdownToWordWorkspace
        skill={skill}
        onBack={onBackToList}
      />
    );
  }

  return (
    <SkillHubDetail
      skillId={skill.id}
      onBack={onBackToList}
    />
  );
}