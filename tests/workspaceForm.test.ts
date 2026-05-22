import { describe, expect, it } from "vitest";
import {
  formStateToInput,
  itemsToLines,
  linesToItems,
  moveTool,
  sortToolsByOrder,
  workspaceToFormState
} from "../renderer/workspaceForm";
import type { Workspace } from "../shared/types";

const toolA = {
  id: "tool_a",
  name: "Tool A",
  type: "command" as const,
  target: "echo a",
  autoStart: false,
  order: 0,
  createdAt: "",
};
const toolB = {
  id: "tool_b",
  name: "Tool B",
  type: "app" as const,
  target: "notepad.exe",
  autoStart: false,
  order: 1,
  createdAt: "",
};
const toolC = {
  id: "tool_c",
  name: "Tool C",
  type: "url" as const,
  target: "https://example.com",
  autoStart: false,
  order: 2,
  createdAt: "",
};
const toolD = {
  id: "tool_d",
  name: "Tool D",
  type: "file" as const,
  target: "readme.md",
  autoStart: false,
  order: 3,
  createdAt: "",
};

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

    const input = formStateToInput(state);
    expect(input.name).toBe("Launcher");
    // formStateToInput normalizes order on existing tools
    expect(input.tools[0].order).toBe(0);
  });

  describe("moveTool", () => {
    it("moves a tool up", () => {
      const tools = [toolA, toolB, toolC, toolD];
      const result = moveTool(tools, 2, "up"); // move C up
      expect(result.map((t) => t.name)).toEqual(["Tool A", "Tool C", "Tool B", "Tool D"]);
      // orders should be reassigned sequentially
      result.forEach((t, i) => expect(t.order).toBe(i));
    });

    it("moves a tool down", () => {
      const tools = [toolA, toolB, toolC, toolD];
      const result = moveTool(tools, 1, "down"); // move B down
      expect(result.map((t) => t.name)).toEqual(["Tool A", "Tool C", "Tool B", "Tool D"]);
      result.forEach((t, i) => expect(t.order).toBe(i));
    });

    it("disallows moving first item up (no-op)", () => {
      const tools = [toolA, toolB, toolC, toolD];
      const result = moveTool(tools, 0, "up");
      expect(result).toEqual(tools);
      expect(result.map((t) => t.name)).toEqual(["Tool A", "Tool B", "Tool C", "Tool D"]);
    });

    it("disallows moving last item down (no-op)", () => {
      const tools = [toolA, toolB, toolC, toolD];
      const result = moveTool(tools, 3, "down");
      expect(result).toEqual(tools);
      expect(result.map((t) => t.name)).toEqual(["Tool A", "Tool B", "Tool C", "Tool D"]);
    });
  });

  describe("sortToolsByOrder", () => {
    it("returns tools sorted by order ascending", () => {
      const unsorted = [
        { ...toolC },
        { ...toolA },
        { ...toolD },
        { ...toolB },
      ];
      const sorted = sortToolsByOrder(unsorted);
      expect(sorted.map((t) => t.name)).toEqual([
        "Tool A", "Tool B", "Tool C", "Tool D",
      ]);
    });
  });

  describe("formStateToInput order normalization", () => {
    it("assigns order based on array index when order is missing", () => {
      const input = formStateToInput({
        name: "test",
        description: "",
        projectFolder: "",
        openProjectFolderOnLaunch: false,
        commands: "",
        urls: [],
        files: [],
        aiContext: "",
        tools: [
          { id: "a", name: "A", type: "command", target: "echo a", autoStart: false, createdAt: "" },
          { id: "b", name: "B", type: "command", target: "echo b", autoStart: true, createdAt: "" },
        ],
      });
      expect(input.tools[0].order).toBe(0);
      expect(input.tools[1].order).toBe(1);
    });

    it("preserves existing order values", () => {
      const input = formStateToInput({
        name: "test",
        description: "",
        projectFolder: "",
        openProjectFolderOnLaunch: false,
        commands: "",
        urls: [],
        files: [],
        aiContext: "",
        tools: [
          { ...toolB, order: 5 },
          { ...toolA, order: 2 },
        ],
      });
      expect(input.tools[0].order).toBe(5);
      expect(input.tools[1].order).toBe(2);
    });
  });
});