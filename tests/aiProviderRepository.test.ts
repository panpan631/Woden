import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as repo from "../database/aiProviderRepository";

describe("aiProviderRepository", () => {
  beforeEach(async () => {
    await repo.open();
  });

  afterEach(() => {
    repo.close();
  });

  it("list 返回预置 DeepSeek", () => {
    const providers = repo.listProviders();

    expect(providers).toHaveLength(1);
    expect(providers[0]).toMatchObject({
      id: "deepseek-default",
      name: "DeepSeek",
      provider: "deepseek",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-chat",
      isBuiltIn: true,
      isActive: true,
    });
  });

  it("getActive 返回激活 provider", () => {
    const active = repo.getActiveProvider();

    expect(active?.id).toBe("deepseek-default");
  });

  it("setActive 切换激活", () => {
    const custom = repo.createProvider({
      name: "OpenAI",
      provider: "openai",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "key",
      model: "gpt-4o",
    });

    const active = repo.setActiveProvider(custom.id);

    expect(active?.id).toBe(custom.id);
    expect(repo.getActiveProvider()?.id).toBe(custom.id);
    expect(repo.listProviders().find((p) => p.id === "deepseek-default")?.isActive).toBe(false);
  });

  it("create 新建 provider", () => {
    const created = repo.createProvider({
      name: "OpenRouter",
      provider: "openrouter",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: "secret",
      model: "openai/gpt-4o",
    });

    expect(created.id).toMatch(/^provider-/);
    expect(created.isBuiltIn).toBe(false);
    expect(created.isActive).toBe(false);
    expect(repo.listProviders().some((p) => p.id === created.id)).toBe(true);
  });

  it("update 修改 provider", () => {
    const created = repo.createProvider({
      name: "Custom",
      provider: "custom",
      baseUrl: "https://example.com/v1",
      apiKey: "old",
      model: "old-model",
    });

    const updated = repo.updateProvider(created.id, {
      name: "Custom Updated",
      apiKey: "new",
      model: "new-model",
    });

    expect(updated).toMatchObject({
      id: created.id,
      name: "Custom Updated",
      apiKey: "new",
      model: "new-model",
    });
  });

  it("delete 删除自定义 provider", () => {
    const created = repo.createProvider({
      name: "Temp",
      provider: "custom",
      baseUrl: "https://example.com/v1",
      apiKey: "key",
      model: "model",
    });

    expect(repo.deleteProvider(created.id)).toBe(true);
    expect(repo.listProviders().some((p) => p.id === created.id)).toBe(false);
  });

  it("内置 provider 不可删除", () => {
    expect(repo.deleteProvider("deepseek-default")).toBe(false);
    expect(repo.getProvider("deepseek-default")).not.toBeNull();
  });
});
