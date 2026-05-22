import { describe, expect, it } from "vitest";
import {
  formStateToInput,
  itemsToLines,
  linesToItems,
  workspaceToFormState
} from "../renderer/workspaceForm";
import type { Workspace } from "../shared/types";

describe("workspace form helpers", () => {
  it("converts textarea lines to trimmed arrays", () => {
    expect(linesToItems(" npm run dev \n\n https://example.com \n")).toEqual([
      "npm run dev",
      "https://example.com"
    ]);
  });

  it("converts arrays back into textarea lines", () => {
    expect(itemsToLines(["npm run dev", "npm test"])).toBe("npm run dev\nnpm test");
  });

  it("maps existing workspaces into editable form state and back to input", () => {
    const workspace: Workspace = {
      id: 3,
      name: "Launcher",
      description: "Desktop launcher",
      projectFolder: "C:\\Projects\\Launcher",
      openProjectFolderOnLaunch: false,
      commands: ["npm run dev"],
      urls: ["https://example.com"],
      files: ["C:\\Projects\\Launcher\\README.md"],
      aiContext: "Stored for future AI chat.",
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: true,
          createdAt: "2026-05-17T00:00:00.000Z"
        }
      ],
      createdAt: "2026-05-17T00:00:00.000Z",
      updatedAt: "2026-05-17T00:00:00.000Z"
    };

    const state = workspaceToFormState(workspace);

    expect(state.commands).toBe("npm run dev");
    expect(formStateToInput(state)).toEqual({
      name: "Launcher",
      description: "Desktop launcher",
      projectFolder: "C:\\Projects\\Launcher",
      openProjectFolderOnLaunch: false,
      commands: ["npm run dev"],
      urls: ["https://example.com"],
      files: ["C:\\Projects\\Launcher\\README.md"],
      aiContext: "Stored for future AI chat.",
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: true,
          createdAt: "2026-05-17T00:00:00.000Z"
        }
      ]
    });
  });
});
