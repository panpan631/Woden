import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as repo from "../database/aiProviderRepository";

describe("aiProviderRepository extra behavior", () => {
  beforeEach(async () => {
    await repo.open();
  });

  afterEach(() => {
    repo.close();
  });

  it("update 可以修改内置 DeepSeek 配置", () => {
    const updated = repo.updateProvider("deepseek-default", {
      apiKey: "sk-test",
      model: "deepseek-reasoner",
    });

    expect(updated?.apiKey).toBe("sk-test");
    expect(updated?.model).toBe("deepseek-reasoner");
  });

  it("setActive 不存在时返回 null", () => {
    expect(repo.setActiveProvider("missing-provider")).toBeNull();
  });

  it("delete 不存在时返回 false", () => {
    expect(repo.deleteProvider("missing-provider")).toBe(false);
  });

  it("migrateLegacySettings 迁移旧设置到激活 Provider", () => {
    const migrated = repo.migrateLegacySettings({
      apiKey: "sk-legacy",
      baseUrl: "https://legacy.example.com",
      model: "legacy-model",
    });

    expect(migrated?.apiKey).toBe("sk-legacy");
    expect(migrated?.baseUrl).toBe("https://legacy.example.com");
    expect(migrated?.model).toBe("legacy-model");
  });

  it("migrateLegacySettings 空设置不覆盖现有 Provider", () => {
    repo.updateProvider("deepseek-default", { apiKey: "sk-existing" });

    const migrated = repo.migrateLegacySettings({ apiKey: "", baseUrl: "", model: "" });

    expect(migrated?.apiKey).toBe("sk-existing");
  });
});
