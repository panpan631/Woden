/**
 * Vault IPC handlers — extracted from main/ipc.ts to reduce file size.
 *
 * PHASE 2-D-0.5: Vault CRUD, file/add, note, tag, reparse handlers.
 */
import { app, ipcMain } from "electron";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { parseFile, isFileSupported } from "../services/fileParser";
import type { VaultRepository } from "../../database/vaultRepository";

async function vaultAddFileToRepo(repo: VaultRepository, filePath: string) {
  const name = path.basename(filePath);
  const parsed = await parseFile(filePath);
  const extractedText =
    parsed.success && parsed.content
      ? parsed.content
      : parsed.error ?? "暂不支持预览此文件类型，但已保存文件路径。";
  return repo.create({
    title: name,
    type: "file",
    pathOrUrl: filePath,
    tags: [],
    extractedText,
    sourcePath: filePath
  });
}

async function vaultAddFolderToRepo(
  repo: VaultRepository,
  folderPath: string
) {
  const { readdir } = await import("node:fs/promises");
  const entries = await readdir(folderPath, { withFileTypes: true });
  const results: VaultItem[] = [];
  for (const entry of entries) {
    if (entry.isFile()) {
      const fullPath = path.join(folderPath, entry.name);
      const item = await vaultAddFileToRepo(repo, fullPath);
      results.push(item);
    }
  }
  return results;
}

import type { VaultItem } from "../../shared/types";

/** Maximum allowed byte length for a Vault note's content (500 KB). */
const VAULT_NOTE_MAX_BYTES = 500 * 1024;

/**
 * Guard that rejects oversized note content before it reaches the repository.
 * Uses Buffer.byteLength for an accurate UTF-8 byte count.
 */
function assertNoteContentSize(content: string): void {
  if (Buffer.byteLength(content ?? "", "utf8") > VAULT_NOTE_MAX_BYTES) {
    throw new Error(
      `笔记内容超过最大限制（${VAULT_NOTE_MAX_BYTES / 1024} KB），请缩短内容后重试。`
    );
  }
}

export function registerVaultHandlers(vaultRepo: VaultRepository): void {
  ipcMain.handle("vault:list", () => vaultRepo.list());

  ipcMain.handle("vault:create", (_event, item) => {
    // Only apply the note content limit to note items.
    // File/URL items store extracted text or path metadata — not user text —
    // File items store full extracted text; the note-size guard is for user-typed notes only.
    if (item?.type === "note" && typeof item?.extractedText === "string") {
      assertNoteContentSize(item.extractedText);
    }
    return vaultRepo.create(item);
  });

  ipcMain.handle("vault:update", (_event, id: string, data) => {
    // No note-size guard here: the item type is not in the payload and an
    // async lookup would be disproportionate. All note-content updates from
    // the renderer go through vault:updateNote (already guarded). The only
    // path that writes extractedText for file items (vault:reparseFile) calls
    // vaultRepo.update() directly, bypassing this handler.
    return vaultRepo.update(id, data);
  });

  ipcMain.handle("vault:delete", (_event, id: string) =>
    vaultRepo.delete(id)
  );

  ipcMain.handle("vault:search", (_event, options) =>
    vaultRepo.search(options)
  );

  ipcMain.handle("vault:addFile", (_event, filePath: string) => {
    // Block unsupported file types before creating any vault item
    if (!isFileSupported(filePath)) {
      return null;
    }
    return vaultAddFileToRepo(vaultRepo, filePath);
  });

  ipcMain.handle("vault:addFolder", async (_event, folderPath: string) => {
    const { readdir } = await import("node:fs/promises");
    const entries = await readdir(folderPath, { withFileTypes: true });
    const items: VaultItem[] = [];
    const skippedNames: string[] = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const fullPath = path.join(folderPath, entry.name);
      if (!isFileSupported(fullPath)) {
        skippedNames.push(entry.name);
        continue;
      }
      const item = await vaultAddFileToRepo(vaultRepo, fullPath);
      items.push(item);
    }
    return { items, skippedCount: skippedNames.length, skippedNames };
  });

  ipcMain.handle("vault:addUrl", async (_event, url: string, title?: string) =>
    vaultRepo.create({
      title: title ?? url,
      type: "url",
      pathOrUrl: url,
      tags: [],
      extractedText: "",
      sourcePath: url
    })
  );

  ipcMain.handle("vault:addNote", async (_event, title: string, content: string) => {
    assertNoteContentSize(content ?? "");
    return vaultRepo.create({
      title: title || "未命名笔记",
      type: "note",
      pathOrUrl: "",
      tags: [],
      extractedText: content ?? "",
      sourcePath: undefined
    });
  });

  ipcMain.handle(
    "vault:updateNote",
    async (_event, id: string, title: string, content: string) => {
      assertNoteContentSize(content ?? "");
      return vaultRepo.update(id, {
        title: title || "未命名笔记",
        extractedText: content ?? ""
      });
    }
  );

  ipcMain.handle("vault:reparseFile", async (_event, id: string) => {
    const item = await vaultRepo.get(id);
    if (!item) throw new Error(`知识库条目 ${id} 不存在`);
    if (item.type !== "file") throw new Error("只有文件类型可以重新读取");

    const filePath = item.sourcePath || item.pathOrUrl;
    const parsed = await parseFile(filePath);
    const extractedText =
      parsed.success && parsed.content
        ? parsed.content
        : parsed.error ?? "暂不支持预览此文件类型，但已保存文件路径。";

    return vaultRepo.update(id, {
      extractedText,
      title: parsed.name || item.title
    });
  });

  ipcMain.handle("vault:listTags", () => vaultRepo.listTags());

  // Phase Vault-Skill: batch-fetch vault items by IDs
  ipcMain.handle("vault:getBatch", async (_event, ids: string[]) => {
    const results: VaultItem[] = [];
    for (const id of ids) {
      const item = await vaultRepo.get(id);
      if (item) results.push(item);
    }
    return results;
  });
}