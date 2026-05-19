import { describe, expect, it } from "vitest";
import { buildWorkspacePrompt } from "../shared/ai/buildWorkspacePrompt";
import type { Workspace } from "../shared/types";

function makeWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 1,
    name: "Test Project",
    description: "",
    projectFolder: "",
    openProjectFolderOnLaunch: false,
    commands: [],
    urls: [],
    files: [],
    aiContext: "",
    tools: [],
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
    ...overrides
  };
}

describe("buildWorkspacePrompt", () => {
  it("includes the workspace name in the intro", () => {
    const prompt = buildWorkspacePrompt(makeWorkspace({ name: "Client Portal" }));
    expect(prompt).toContain("Client Portal");
    expect(prompt).toContain("AI 助手");
  });

  it("includes the project folder path", () => {
    const prompt = buildWorkspacePrompt(
      makeWorkspace({ projectFolder: "C:\\Projects\\App" })
    );
    expect(prompt).toContain("C:\\Projects\\App");
    expect(prompt).toContain("项目路径");
  });

  it("includes enriched URL info for known services", () => {
    const prompt = buildWorkspacePrompt(
      makeWorkspace({ urls: ["https://github.com/user/repo"] })
    );
    expect(prompt).toContain("github.com/user/repo");
    expect(prompt).toContain("GitHub");
    expect(prompt).toContain("代码仓库");
  });

  it("includes raw URL without label for unknown services", () => {
    const url = "https://my-internal-dashboard.example.com";
    const prompt = buildWorkspacePrompt(makeWorkspace({ urls: [url] }));
    expect(prompt).toContain(url);
  });

  it("includes file basenames", () => {
    const prompt = buildWorkspacePrompt(
      makeWorkspace({ files: ["C:\\Projects\\App\\README.md"] })
    );
    expect(prompt).toContain("README.md");
  });

  it("includes tool names and types", () => {
    const prompt = buildWorkspacePrompt(
      makeWorkspace({
        tools: [
          {
            id: "t1",
            name: "Dev Server",
            type: "command",
            target: "npm run dev",
            createdAt: "2024-01-01T00:00:00.000Z"
          }
        ]
      })
    );
    expect(prompt).toContain("Dev Server");
    expect(prompt).toContain("执行命令");
    expect(prompt).toContain("npm run dev");
  });

  it("includes the AI context notes", () => {
    const prompt = buildWorkspacePrompt(
      makeWorkspace({ aiContext: "使用 TypeScript，不允许 any" })
    );
    expect(prompt).toContain("使用 TypeScript，不允许 any");
    expect(prompt).toContain("AI 上下文");
  });

  it("omits empty sections — no project folder", () => {
    const prompt = buildWorkspacePrompt(makeWorkspace({ projectFolder: "" }));
    expect(prompt).not.toContain("项目路径");
  });

  it("omits empty sections — no urls", () => {
    const prompt = buildWorkspacePrompt(makeWorkspace({ urls: [] }));
    expect(prompt).not.toContain("关联链接");
  });

  it("omits empty sections — no files", () => {
    const prompt = buildWorkspacePrompt(makeWorkspace({ files: [] }));
    expect(prompt).not.toContain("关联文件");
  });

  it("omits empty sections — no tools", () => {
    const prompt = buildWorkspacePrompt(makeWorkspace({ tools: [] }));
    expect(prompt).not.toContain("本地工具");
  });

  it("always ends with a general assistant fallback line", () => {
    const prompt = buildWorkspacePrompt(makeWorkspace());
    expect(prompt).toContain("通用 AI 助手");
  });
});
