import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as repo from "../database/skillProjectRepository";

// ── Lifecycle ─────────────────────────────────────────────────────────────────

beforeAll(async () => {
  await repo.open();
});

afterAll(async () => {
  await repo.close();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function createTestProject(suffix = ""): string {
  const id = `test-${Date.now()}-${suffix || Math.random().toString(36).slice(2, 6)}`;
  repo.createProject(id, "pm-thinking", `测试项目${suffix}`, "build");
  return id;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("skillProjectRepository", () => {
  describe("CRUD", () => {
    it("creates and retrieves a project", () => {
      const id = createTestProject("crud");
      const project = repo.getProject(id);
      expect(project).not.toBeNull();
      expect(project!.id).toBe(id);
      expect(project!.skillId).toBe("pm-thinking");
      expect(project!.tabLabel).toBe("测试项目crud");
      expect(project!.modeId).toBe("build");
      expect(project!.formData).toBe("{}");
      expect(project!.createdAt).toBeTruthy();
      expect(project!.updatedAt).toBeTruthy();
    });

    it("returns null for unknown project", () => {
      expect(repo.getProject("nonexistent-id")).toBeNull();
    });

    it("lists all projects", () => {
      const id = createTestProject("list");
      const all = repo.listProjects();
      expect(all.length).toBeGreaterThanOrEqual(1);
      expect(all.some((p) => p.id === id)).toBe(true);
    });

    it("lists projects filtered by skillId", () => {
      const id = createTestProject("filter");
      const pmProjects = repo.listProjects("pm-thinking");
      expect(pmProjects.some((p) => p.id === id)).toBe(true);
      const unknownProjects = repo.listProjects("unknown-skill");
      expect(unknownProjects.some((p) => p.id === id)).toBe(false);
    });

    it("updates a project", () => {
      const id = createTestProject("update");
      const updated = repo.updateProject(id, { tabLabel: "已更新" });
      expect(updated).not.toBeNull();
      expect(updated!.tabLabel).toBe("已更新");
      const project = repo.getProject(id);
      expect(project!.tabLabel).toBe("已更新");
    });

    it("updateProjectFormData updates formData", () => {
      const id = createTestProject("formdata");
      const newFormData = JSON.stringify({ mode: "analyze", step: 3 });
      const updated = repo.updateProjectFormData(id, newFormData);
      expect(updated).not.toBeNull();
      expect(updated!.formData).toBe(newFormData);
      const project = repo.getProject(id);
      expect(project!.formData).toBe(newFormData);
    });

    it("renameProject renames tab label", () => {
      const id = createTestProject("rename");
      const renamed = repo.renameProject(id, "重命名");
      expect(renamed).not.toBeNull();
      expect(renamed!.tabLabel).toBe("重命名");
      const project = repo.getProject(id);
      expect(project!.tabLabel).toBe("重命名");
    });

    it("deletes a project", () => {
      const id = createTestProject("delete");
      expect(repo.deleteProject(id)).toBe(true);
      expect(repo.getProject(id)).toBeNull();
      expect(repo.deleteProject("nonexistent")).toBe(false);
    });

    it("deletes only the specified project", () => {
      const id1 = createTestProject("del1");
      const id2 = createTestProject("del2");
      repo.deleteProject(id1);
      expect(repo.getProject(id1)).toBeNull();
      expect(repo.getProject(id2)).not.toBeNull();
    });
  });

  describe("edge cases", () => {
    it("handles empty form data", () => {
      const id = `empty-${Date.now()}`;
      repo.createProject(id, "pm-thinking", "空数据", "build", "");
      const project = repo.getProject(id);
      expect(project!.formData).toBe("");
    });

    it("handles complex form data", () => {
      const id = `complex-${Date.now()}`;
      const complexData = JSON.stringify({
        steps: [1, 2, 3],
        title: "产品分析",
        tags: ["产品", "框架"]
      });
      repo.createProject(id, "pm-thinking", "复杂数据", "analyze", complexData);
      const project = repo.getProject(id);
      expect(project!.formData).toBe(complexData);
    });

    it("returns empty array when no projects exist for unknown skill", () => {
      const result = repo.listProjects("____nonexistent____");
      expect(result).toEqual([]);
    });
  });

  describe("exists", () => {
    // We test that open/close are idempotent
    it("can open and close multiple times", async () => {
      await repo.close();
      await repo.open();
      const id = createTestProject("reopen");
      expect(repo.getProject(id)).not.toBeNull();
    });
  });
});
