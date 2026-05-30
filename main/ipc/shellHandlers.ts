import { ipcMain, shell } from "electron";
import path from "node:path";

function validatePath(filePath: unknown): string | null {
  if (!filePath || typeof filePath !== "string" || filePath.trim() === "") {
    return "路径不能为空";
  }
  if (!path.isAbsolute(filePath)) {
    return "仅支持绝对路径";
  }
  if (/^(https?|ftp|file|mailto|tel):\/\//i.test(filePath)) {
    return "不支持 URL 格式路径";
  }
  // Reject UNC paths on Windows (\\server\share) — unexpected network access
  if (process.platform === "win32" && filePath.startsWith("\\\\")) {
    return "不支持 UNC 网络路径";
  }
  return null;
}

export function registerShellHandlers(): void {
  ipcMain.handle("shell:openPath", async (_event, filePath: string): Promise<string> => {
    const err = validatePath(filePath);
    if (err) return err;
    try {
      return await shell.openPath(filePath); // "" on success, error string on failure
    } catch (e) {
      return e instanceof Error ? e.message : "打开目录失败";
    }
  });

  ipcMain.handle("shell:showItemInFolder", async (_event, filePath: string): Promise<void> => {
    const err = validatePath(filePath);
    if (err) throw new Error(err);
    shell.showItemInFolder(filePath);
  });
}
