import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as repo from "../database/skillCategoryRepository";

describe("skillCategoryRepository", () => {
  beforeEach(async () => {
    await repo.open();
  });

  afterEach(() => {
    repo.close();
  });

  it("list 返回内置分类", () => {
    const categories = repo.listCategories();

    expect(categories.map((c) => c.name)).toEqual(["产品", "运营", "销售", "AI 工作流", "Runtime 工具", "其他"]);
    expect(categories.every((c) => c.isBuiltIn)).toBe(true);
  });

  it("create 新建分类", () => {
    const category = repo.createCategory("增长");

    expect(category.name).toBe("增长");
    expect(category.isBuiltIn).toBe(false);
    expect(repo.listCategories().some((c) => c.id === category.id)).toBe(true);
  });

  it("rename 重命名分类", () => {
    const category = repo.createCategory("临时");

    const renamed = repo.renameCategory(category.id, "增长");

    expect(renamed?.name).toBe("增长");
  });

  it("delete 删除自定义分类", () => {
    const category = repo.createCategory("待删除");

    expect(repo.deleteCategory(category.id)).toBe(true);
    expect(repo.getCategory(category.id)).toBeNull();
  });

  it("内置分类可删除（只有前端 '全部' 不可删除）", () => {
    expect(repo.deleteCategory("product")).toBe(true);
    expect(repo.getCategory("product")).toBeNull();
  });
});