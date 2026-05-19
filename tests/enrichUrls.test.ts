import { describe, expect, it } from "vitest";
import { classifyUrl } from "../shared/ai/enrichUrls";

describe("classifyUrl", () => {
  it("recognises GitHub", () => {
    const result = classifyUrl("https://github.com/user/repo");
    expect(result).not.toBeNull();
    expect(result?.service).toBe("GitHub");
    expect(result?.category).toBe("代码仓库");
  });

  it("recognises GitHub with www prefix", () => {
    const result = classifyUrl("https://www.github.com/user/repo");
    expect(result?.service).toBe("GitHub");
  });

  it("recognises DeepSeek chat", () => {
    const result = classifyUrl("https://chat.deepseek.com");
    expect(result?.service).toBe("DeepSeek Chat");
    expect(result?.category).toBe("AI 对话");
  });

  it("recognises DeepSeek platform", () => {
    const result = classifyUrl("https://platform.deepseek.com/api-keys");
    expect(result?.service).toBe("DeepSeek 开放平台");
  });

  it("recognises Notion without www", () => {
    const result = classifyUrl("https://notion.so/workspace");
    expect(result?.service).toBe("Notion");
    expect(result?.category).toBe("笔记/知识库");
  });

  it("recognises Notion with www", () => {
    const result = classifyUrl("https://www.notion.so/workspace");
    expect(result?.service).toBe("Notion");
  });

  it("recognises Vercel", () => {
    const result = classifyUrl("https://vercel.com/team/project");
    expect(result?.service).toBe("Vercel");
    expect(result?.category).toBe("云部署");
  });

  it("recognises npm", () => {
    const result = classifyUrl("https://www.npmjs.com/package/react");
    expect(result?.service).toBe("npm");
    expect(result?.category).toBe("包管理");
  });

  it("recognises Stack Overflow", () => {
    const result = classifyUrl("https://stackoverflow.com/questions/123");
    expect(result?.service).toBe("Stack Overflow");
    expect(result?.category).toBe("技术问答");
  });

  it("returns null for unknown domains", () => {
    expect(classifyUrl("https://my-internal-dashboard.example.com")).toBeNull();
  });

  it("returns null for malformed URLs without throwing", () => {
    expect(classifyUrl("not-a-url")).toBeNull();
    expect(classifyUrl("")).toBeNull();
    expect(classifyUrl("://bad")).toBeNull();
  });

  it("is case-insensitive for the hostname", () => {
    const result = classifyUrl("https://GITHUB.COM/user/repo");
    expect(result?.service).toBe("GitHub");
  });
});
