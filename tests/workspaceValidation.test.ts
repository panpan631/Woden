import { describe, expect, it } from "vitest";
import { validateWorkspaceInput, ValidationError } from "../shared/validation";

describe("validateWorkspaceInput", () => {
  it("requires a non-empty workspace name", () => {
    expect(() =>
      validateWorkspaceInput({
        name: "   ",
        commands: [],
        urls: [],
        files: []
      })
    ).toThrow(ValidationError);
  });

  it("normalizes optional text fields and resource arrays", () => {
    const result = validateWorkspaceInput({
      name: "  Client Portal  ",
      description: undefined,
      projectFolder: "  C:\\Projects\\ClientPortal  ",
      commands: [" npm run dev ", "", " code . "],
      urls: [" https://example.com ", "  "],
      files: [" C:\\notes.txt "],
      aiContext: undefined
    });

    expect(result).toEqual({
      name: "Client Portal",
      pinned: false,
      description: "",
      projectFolder: "C:\\Projects\\ClientPortal",
      openProjectFolderOnLaunch: false,
      commands: ["npm run dev", "code ."],
      urls: ["https://example.com"],
      files: ["C:\\notes.txt"],
      aiContext: "",
      tools: []
    });
  });

  it("preserves pinned when provided", () => {
    const result = validateWorkspaceInput({
      name: "Pinned Workspace",
      pinned: true,
      commands: [],
      urls: [],
      files: []
    });

    expect(result.pinned).toBe(true);
  });

  it("rejects non-array resources", () => {
    expect(() =>
      validateWorkspaceInput({
        name: "Bad Resources",
        commands: "npm run dev",
        urls: [],
        files: []
      })
    ).toThrow("commands must be an array");
  });
});
