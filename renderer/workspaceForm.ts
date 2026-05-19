import type { Workspace, WorkspaceInput, WorkspaceTool } from "../shared/types";

export interface WorkspaceFormState {
  name: string;
  description: string;
  projectFolder: string;
  openProjectFolderOnLaunch: boolean;
  commands: string; // textarea string
  urls: string[];   // list of URL strings
  files: string[];  // list of file path strings
  aiContext: string;
  tools: WorkspaceTool[];
}

export function emptyFormState(): WorkspaceFormState {
  return {
    name: "",
    description: "",
    projectFolder: "",
    openProjectFolderOnLaunch: false,
    commands: "",
    urls: [],
    files: [],
    aiContext: "",
    tools: []
  };
}

export function linesToItems(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function itemsToLines(items: string[]): string {
  return items.join("\n");
}

export function workspaceToFormState(workspace: Workspace): WorkspaceFormState {
  return {
    name: workspace.name,
    description: workspace.description,
    projectFolder: workspace.projectFolder,
    openProjectFolderOnLaunch: workspace.openProjectFolderOnLaunch,
    commands: itemsToLines(workspace.commands),
    urls: workspace.urls,
    files: workspace.files,
    aiContext: workspace.aiContext,
    tools: workspace.tools ?? []
  };
}

export function formStateToInput(state: WorkspaceFormState): WorkspaceInput {
  return {
    name: state.name.trim(),
    description: state.description.trim(),
    projectFolder: state.projectFolder.trim(),
    openProjectFolderOnLaunch: state.openProjectFolderOnLaunch,
    commands: linesToItems(state.commands),
    urls: state.urls,
    files: state.files,
    aiContext: state.aiContext.trim(),
    tools: state.tools
  };
}
