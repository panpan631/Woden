import React from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { SkillFormRenderer } from "./SkillFormRenderer";
import { SkillHubDetail } from "./SkillHubDetail";
import { MarkdownToWordWorkspace } from "./MarkdownToWordWorkspace";
import { PromptWorkflowBuilderWorkspace } from "./PromptWorkflowBuilderWorkspace";
import { EnvironmentCheckWorkspace } from "./EnvironmentCheckWorkspace";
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
 * other specific skills to their dedicated workspaces,
 * and unknown Hub skills to the generic SkillHubDetail.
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

  // prompt_workflow_builder — AI Workflow Skill: renderer-side deterministic transformation
  if (skill.id === "prompt_workflow_builder") {
    return (
      <PromptWorkflowBuilderWorkspace
        skill={skill}
        onBack={onBackToList}
      />
    );
  }

  // environment_check — Runtime Tool Skill: checks in main process (constrained execFile), renderer invokes safe IPC only
  if (skill.id === "environment_check") {
    return (
      <EnvironmentCheckWorkspace
        skill={skill}
        onBack={onBackToList}
      />
    );
  }

  return (
    <SkillHubDetail
      skill={skill}
      skillId={skill.id}
      onBack={onBackToList}
    />
  );
}