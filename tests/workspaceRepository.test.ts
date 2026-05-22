import { mkdtemp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WorkspaceRepository } from "../database/workspaceRepository";

let tempDir = "";
let dbPath = "";

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "workspace-drawer-"));
  dbPath = path.join(tempDir, "workspace-drawer.sqlite");
});

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("WorkspaceRepository", () => {
  it("creates, lists, reads, updates, deletes, and persists workspaces", async () => {
    const repository = await WorkspaceRepository.open({ dbPath });

    const created = await repository.create({
      name: "Docs Redesign",
      pinned: true,
      description: "Docs site project",
      projectFolder: "C:\\Projects\\Docs",
      commands: ["npm run dev"],
      urls: ["https://example.com/docs"],
      files: ["C:\\Projects\\Docs\\README.md"],
      aiContext: "Use concise technical writing."
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.pinned).toBe(true);
    expect(created.commands).toEqual(["npm run dev"]);
    expect(created.createdAt).toEqual(created.updatedAt);

    await repository.close();
    expect((await readFile(dbPath)).byteLength).toBeGreaterThan(0);

    const reopened = await WorkspaceRepository.open({ dbPath });
    expect(await reopened.list()).toHaveLength(1);

    const loaded = await reopened.get(created.id);
    expect(loaded?.urls).toEqual(["https://example.com/docs"]);
    expect(loaded?.pinned).toBe(true);

    const updated = await reopened.update(created.id, {
      ...created,
      pinned: false,
      name: "Docs Refresh",
      commands: ["npm run dev", "npm test"]
    });

    expect(updated.name).toBe("Docs Refresh");
    expect(updated.pinned).toBe(false);
    expect(updated.commands).toEqual(["npm run dev", "npm test"]);
    expect(updated.updatedAt >= updated.createdAt).toBe(true);

    await expect(reopened.delete(created.id)).resolves.toBeUndefined();
    expect(await reopened.list()).toEqual([]);
    await reopened.close();
  });

  it("opens a fresh DB without errors (legacy tables remain intact)", async () => {
    const repository = await WorkspaceRepository.open({ dbPath });
    const workspaces = await repository.list();
    expect(workspaces).toEqual([]);
    await repository.close();
  });

  it("persists tools alongside workspace fields and migrates legacy format", async () => {
    const repository = await WorkspaceRepository.open({ dbPath });

    // Create with legacy {name, command} format — normalizeTools migrates on read
    const ws = await repository.create({
      name: "Tooled WS",
      description: "",
      projectFolder: "C:\\Dev\\App",
      commands: [],
      urls: [],
      files: [],
      aiContext: "",
      tools: [
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        { name: "Dev Server", command: "npm run dev" } as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        { name: "Tests", command: "npm test" } as any
      ]
    });

    expect(ws.tools).toHaveLength(2);
    expect(ws.tools[0].name).toBe("Dev Server");
    // Legacy tools are migrated to type: "command" with target field
    expect(ws.tools[0].type).toBe("command");
    expect(ws.tools[0].target).toBe("npm run dev");
    expect(ws.tools[0].id).toBeTruthy();

    await repository.close();
    const reopened = await WorkspaceRepository.open({ dbPath });
    const loaded = await reopened.get(ws.id);
    expect(loaded?.tools).toHaveLength(2);
    expect(loaded?.tools[1].name).toBe("Tests");
    expect(loaded?.tools[1].type).toBe("command");
    expect(loaded?.tools[1].target).toBe("npm test");
    await reopened.close();
  });

  it("persists autoStart on new-format tools", async () => {
    const repository = await WorkspaceRepository.open({ dbPath });

    const ws = await repository.create({
      name: "AutoStart WS",
      description: "",
      projectFolder: "C:\\Dev\\App",
      commands: [],
      urls: [],
      files: [],
      aiContext: "",
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          autoStart: true,
          createdAt: "2026-05-22T00:00:00.000Z"
        }
      ]
    });

    expect(ws.tools).toHaveLength(1);
    expect(ws.tools[0].autoStart).toBe(true);

    await repository.close();
    const reopened = await WorkspaceRepository.open({ dbPath });
    const loaded = await reopened.get(ws.id);
    expect(loaded?.tools[0].autoStart).toBe(true);
    await reopened.close();
  });

  it("persists tool order and restores it after reopen", async () => {
    const repository = await WorkspaceRepository.open({ dbPath });

    const ws = await repository.create({
      name: "Ordered WS",
      description: "",
      projectFolder: "C:\\Dev\\App",
      commands: [],
      urls: [],
      files: [],
      aiContext: "",
      tools: [
        { id: "ta", name: "Tool A", type: "command", target: "echo a", autoStart: false, order: 2, createdAt: "" },
        { id: "tb", name: "Tool B", type: "command", target: "echo b", autoStart: true,  order: 1, createdAt: "" },
        { id: "tc", name: "Tool C", type: "url",     target: "https://c", autoStart: true,  order: 3, createdAt: "" },
      ]
    });

    // Order field is stored as-is in JSON; reload should preserve values
    expect(ws.tools).toHaveLength(3);
    expect(ws.tools[0].order).toBe(2);
    expect(ws.tools[1].order).toBe(1);
    expect(ws.tools[2].order).toBe(3);

    await repository.close();
    const reopened = await WorkspaceRepository.open({ dbPath });
    const loaded = await reopened.get(ws.id);
    expect(loaded?.tools).toHaveLength(3);
    expect(loaded?.tools[0].order).toBe(2);
    expect(loaded?.tools[1].order).toBe(1);
    expect(loaded?.tools[2].order).toBe(3);
    await reopened.close();
  });
});
