import { app, dialog, ipcMain } from "electron";
import { readFileSync } from "node:fs";
import { readFile, writeFile, readdir as fsReaddir } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import type {
  AiSettings,
  ChatMessage,
  FileReadResult,
  WorkspaceInput,
  WorkspaceToolType,
  VaultItem
} from "../shared/types";
import { normalizeTools } from "../shared/validation";
import { WorkspaceRepository } from "../database/workspaceRepository";
import { VaultRepository } from "../database/vaultRepository";
import { launchWorkspace } from "./launchWorkspace";
import { createElectronToolRunnerDeps, runTool } from "./services/toolRunner";
import { resolveWindowsShortcut } from "./services/toolTargetResolver";
import {
  searchInstalledApps,
  refreshInstalledAppsCache
} from "./services/installedAppsCache";
import { createDefaultValidatorDeps, validateToolTarget } from "./services/toolValidator";
import { getAiSettings, saveAiSettings } from "./aiSettings";
import { deleteChatHistory, getChatHistory, saveChatHistory } from "./chatHistory";
import { buildChatMarkdown, exportChatToPdf, exportChatToWord } from "./exportChat";
import { buildWorkspaceContext } from "../shared/ai/contextBuilder";
import { registerAiHandlers } from "./ipc/aiHandlers";
import { registerVaultHandlers } from "./ipc/vaultHandlers";

// ── Helpers ───────────────────────────────────────────────────────────────────

function safeFileBaseName(name: string): string {
  return (name || "导出文件").replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");
}

const TEXT_FILE_EXTENSIONS = new Set([
  ".txt", ".md", ".markdown", ".json", ".csv",
  ".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs", ".java",
  ".c", ".cpp", ".cs", ".html", ".css", ".xml", ".yaml", ".yml", ".log"
]);

const DATA_FILE_EXTENSIONS = new Set([".xlsx", ".xls", ".xlsm", ".et", ".ett"]);
const IMAGE_FILE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg"]);

function truncateForAi(content: string, maxLength = 30000): string {
  return content.length > maxLength
    ? `${content.slice(0, maxLength)}\n\n[内容已截断，仅保留前 ${maxLength.toLocaleString("zh-CN")} 个字符]`
    : content;
}

function decodeXmlText(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, '"')
    .replace(/'/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function readOfficeZipText(filePath: string, kind: "word" | "ppt"): Promise<string> {
  const buffer = await readFile(filePath);
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files).filter((entry) => {
    if (entry.dir) return false;
    return kind === "word"
      ? entry.name === "word/document.xml"
      : /^ppt\/slides\/slide\d+\.xml$/.test(entry.name);
  });
  const chunks = await Promise.all(
    entries.map(async (entry) => decodeXmlText(await entry.async("string")))
  );
  return truncateForAi(chunks.filter(Boolean).join("\n\n"));
}

async function readPdfText(filePath: string): Promise<string> {
  const buffer = await readFile(filePath);
  const raw = buffer.toString("latin1");
  const matches = [...raw.matchAll(/\(([^()]{2,500})\)\s*Tj/g)].map((m) =>
    m[1].replace(/\\([()\\])/g, "$1")
  );
  if (matches.length === 0) {
    return "已附加 PDF 文件，但未能从该 PDF 中提取可读文本。若它是扫描件，请先转换为可复制文字。";
  }
  return truncateForAi(matches.join("\n"));
}

// ── Data summary for AI (CSV/Excel) ──────────────────────────────────────────
// Minimal inline version — no dependency on removed dataAnalysis.ts

function buildCsvSummary(filePath: string): string {
  const raw = readFileSync(filePath, "utf-8");
  const lines = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim() !== "");
  const header = lines[0] ?? "";
  const dataLines = lines.slice(1);
  return `文件：${path.basename(filePath)}\n行数：${dataLines.length}，列：${header}\n前5行样例：\n${dataLines.slice(0, 5).join("\n")}`;
}

function buildExcelSummary(filePath: string): string {
  try {
    const wb = XLSX.readFile(filePath, { cellText: true, cellDates: false });
    const sheetName = wb.SheetNames[0] ?? "";
    const sheet = wb.Sheets[sheetName];
    if (!sheet) return `文件：${path.basename(filePath)}（工作簿为空）`;
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      raw: false,
      defval: ""
    }) as string[][];
    const header = (rows[0] ?? []).join(", ");
    const dataRows = rows.slice(1);
    return `文件：${path.basename(filePath)}${sheetName ? `（工作表：${sheetName}）` : ""}\n行数：${dataRows.length}，列：${header}\n前5行样例：\n${dataRows.slice(0, 5).map((r) => r.join(", ")).join("\n")}`;
  } catch (err) {
    return `文件：${path.basename(filePath)}（读取失败：${err instanceof Error ? err.message : String(err)}）`;
  }
}

async function readFileForAiContext(filePath: string): Promise<FileReadResult> {
  const ext = path.extname(filePath).toLowerCase();
  const name = path.basename(filePath);

  if (ext === ".csv") {
    return { name, path: filePath, type: "data", content: buildCsvSummary(filePath) };
  }

  if (DATA_FILE_EXTENSIONS.has(ext)) {
    return { name, path: filePath, type: "data", content: buildExcelSummary(filePath) };
  }

  if (TEXT_FILE_EXTENSIONS.has(ext)) {
    const content = await readFile(filePath, "utf-8");
    return { name, path: filePath, type: "text", content: truncateForAi(content) };
  }

  if (ext === ".docx") {
    return {
      name, path: filePath, type: "text",
      content: await readOfficeZipText(filePath, "word")
    };
  }

  if (ext === ".pptx") {
    return {
      name, path: filePath, type: "text",
      content: await readOfficeZipText(filePath, "ppt")
    };
  }

  if (ext === ".pdf") {
    return { name, path: filePath, type: "text", content: await readPdfText(filePath) };
  }

  if (IMAGE_FILE_EXTENSIONS.has(ext)) {
    return {
      name, path: filePath, type: "unsupported",
      content: "图片已作为附件加入对话。当前 AI 文本接口无法直接读取图片像素，请在消息中描述图片内容。"
    };
  }

  return {
    name, path: filePath, type: "unsupported",
    content: `暂不支持读取 ${ext || "该"} 格式的正文内容。`
  };
}

export function registerWorkspaceIpc(repository: WorkspaceRepository, vaultRepo: VaultRepository): void {

  // ── Workspace CRUD ────────────────────────────────────────────────────────
  ipcMain.handle("workspace:list", () => repository.list());

  ipcMain.handle("workspace:get", (_event, id: number) => repository.get(id));

  ipcMain.handle("workspace:create", (_event, data: Partial<WorkspaceInput>) =>
    repository.create(data)
  );

  ipcMain.handle(
    "workspace:update",
    (_event, id: number, data: Partial<WorkspaceInput>) => repository.update(id, data)
  );

  ipcMain.handle("workspace:delete", async (_event, id: number) => {
    await repository.delete(id);
    await deleteChatHistory(app.getPath("userData"), id);
  });

  // ── Launch ────────────────────────────────────────────────────────────────
  ipcMain.handle("workspace:launch", async (_event, id: number) => {
    const workspace = await repository.get(id);
    if (!workspace) throw new Error(`工作空间 ${id} 不存在`);
    return launchWorkspace(workspace);
  });

  // ── Run workspace tool ────────────────────────────────────────────────────
  ipcMain.handle(
    "workspace:runTool",
    async (_event, workspaceId: number, toolId: string) => {
      const workspace = await repository.get(workspaceId);
      if (!workspace) throw new Error(`工作空间 ${workspaceId} 不存在`);

      const tool = workspace.tools.find((t) => t.id === toolId);
      if (!tool) throw new Error(`工具 ID "${toolId}" 不存在`);

      const cwd = workspace.projectFolder || undefined;
      return runTool(tool, cwd, createElectronToolRunnerDeps());
    }
  );

  // ── File / folder pickers ─────────────────────────────────────────────────
  ipcMain.handle("workspace:pickFolder", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "选择项目文件夹",
      properties: ["openDirectory"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  ipcMain.handle("workspace:pickFiles", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "选择文件",
      filters: [
        { name: "表格文件", extensions: ["xlsx", "xls", "xlsm", "csv", "et", "ett"] },
        { name: "WPS 文档", extensions: ["wps", "wpt", "et", "ett"] },
        { name: "Office 文档", extensions: ["docx", "doc", "pptx", "ppt", "pdf"] },
        { name: "文本/代码", extensions: ["txt", "md", "json", "ts", "js", "py", "go", "rs"] },
        { name: "所有文件", extensions: ["*"] }
      ],
      properties: ["openFile", "multiSelections"]
    });
    return canceled ? [] : filePaths;
  });

  // ── Tool target pickers ───────────────────────────────────────────────────
  ipcMain.handle("tool:pickProgram", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "选择程序",
      filters: [
        { name: "程序与快捷方式", extensions: ["exe", "lnk", "bat", "cmd"] },
        { name: "应用程序 (.exe)", extensions: ["exe"] },
        { name: "桌面快捷方式 (.lnk)", extensions: ["lnk"] },
        { name: "所有文件", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  ipcMain.handle("tool:pickScript", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "选择脚本文件",
      filters: [
        { name: "脚本文件", extensions: ["bat", "cmd", "ps1", "py", "js", "ts", "sh", "vbs"] },
        { name: "批处理脚本 (.bat .cmd)", extensions: ["bat", "cmd"] },
        { name: "PowerShell 脚本 (.ps1)", extensions: ["ps1"] },
        { name: "Python 脚本 (.py)", extensions: ["py"] },
        { name: "Node.js 脚本 (.js .ts)", extensions: ["js", "ts"] },
        { name: "Shell 脚本 (.sh)", extensions: ["sh"] },
        { name: "所有文件", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  // ── Tool target validation ────────────────────────────────────────────────
  ipcMain.handle(
    "tool:validateTarget",
    (_event, type: WorkspaceToolType, target: string) =>
      validateToolTarget(type, target, createDefaultValidatorDeps())
  );

  // ── Shortcut resolution ───────────────────────────────────────────────────
  ipcMain.handle(
    "tool:resolveShortcut",
    (_event, lnkPath: string) => resolveWindowsShortcut(lnkPath)
  );

  // ── Installed apps search ────────────────────────────────────────────────
  ipcMain.handle(
    "tool:searchInstalledApps",
    (_event, keyword: string) => searchInstalledApps(keyword)
  );

  ipcMain.handle(
    "tool:refreshInstalledAppsCache",
    () => refreshInstalledAppsCache()
  );

  // ── Tool test-open ────────────────────────────────────────────────────────
  ipcMain.handle(
    "tool:testOpen",
    async (_event, type: WorkspaceToolType, target: string) => {
      const tool = {
        id: "__test__",
        name: "test",
        type,
        target,
        createdAt: new Date().toISOString()
      };
      try {
        const result = await runTool(tool, undefined, createElectronToolRunnerDeps());
        if (result.success) {
          const msg =
            type === "script" || type === "command"
              ? `测试成功：${result.output.slice(0, 300)}`
              : "测试成功，可以打开。";
          return { success: true, message: msg };
        }
        return { success: false, message: `测试失败：${result.output.slice(0, 300)}` };
      } catch (err) {
        return {
          success: false,
          message: `测试失败：${err instanceof Error ? err.message : String(err)}`
        };
      }
    }
  );

  // ── Read file for AI context ──────────────────────────────────────────────
  ipcMain.handle("workspace:readFileForAi", (_event, filePath: string) =>
    readFileForAiContext(filePath)
  );

  // ── Export workspace to JSON ──────────────────────────────────────────────
  ipcMain.handle("workspace:export", async (_event, id: number) => {
    const workspace = await repository.get(id);
    if (!workspace) throw new Error(`工作空间 ${id} 不存在`);

    const { filePath, canceled } = await dialog.showSaveDialog({
      title: "导出工作空间",
      defaultPath: `${workspace.name}.json`,
      filters: [{ name: "JSON 文件", extensions: ["json"] }]
    });

    if (canceled || !filePath) return { canceled: true };

    const exportData: WorkspaceInput = {
      name: workspace.name,
      description: workspace.description,
      projectFolder: workspace.projectFolder,
      openProjectFolderOnLaunch: workspace.openProjectFolderOnLaunch,
      commands: workspace.commands,
      urls: workspace.urls,
      files: workspace.files,
      aiContext: workspace.aiContext,
      tools: workspace.tools
    };

    await writeFile(filePath, JSON.stringify(exportData, null, 2), "utf-8");
    return { canceled: false, filePath };
  });

  // ── Import workspace from JSON ────────────────────────────────────────────
  ipcMain.handle("workspace:import", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "导入工作空间",
      filters: [{ name: "JSON 文件", extensions: ["json"] }],
      properties: ["openFile"]
    });

    if (canceled || filePaths.length === 0) return null;

    const content = await readFile(filePaths[0], "utf-8");

    let raw: Record<string, unknown>;
    try {
      const parsed = JSON.parse(content) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("文件内容不是有效的工作空间对象");
      }
      raw = parsed as Record<string, unknown>;
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : "无效的 JSON 文件");
    }

    // normalizeTools handles both legacy {name,command} and new {id,type,target,...}
    const tools = normalizeTools(Array.isArray(raw["tools"]) ? raw["tools"] : []);

    return repository.create({
      name: typeof raw["name"] === "string" ? raw["name"] : "",
      description: typeof raw["description"] === "string" ? raw["description"] : "",
      projectFolder: typeof raw["projectFolder"] === "string" ? raw["projectFolder"] : "",
      openProjectFolderOnLaunch:
        typeof raw["openProjectFolderOnLaunch"] === "boolean"
          ? raw["openProjectFolderOnLaunch"]
          : false,
      commands: Array.isArray(raw["commands"])
        ? (raw["commands"] as unknown[]).filter((x): x is string => typeof x === "string")
        : [],
      urls: Array.isArray(raw["urls"])
        ? (raw["urls"] as unknown[]).filter((x): x is string => typeof x === "string")
        : [],
      files: Array.isArray(raw["files"])
        ? (raw["files"] as unknown[]).filter((x): x is string => typeof x === "string")
        : [],
      aiContext: typeof raw["aiContext"] === "string" ? raw["aiContext"] : "",
      tools
    });
  });

  // ── Workspace archive (for delete confirmation) ───────────────────────────
  ipcMain.handle("workspace:getArchive", async (_event, id: number) => {
    const workspace = await repository.get(id);
    if (!workspace) throw new Error(`工作空间 ${id} 不存在`);
    const chatMessages = await getChatHistory(app.getPath("userData"), id);
    return { workspace, chatHistory: chatMessages, exportedAt: new Date().toISOString() };
  });

  // ── Chat History ──────────────────────────────────────────────────────────
  ipcMain.handle("chat:getHistory", (_event, workspaceId: number) =>
    getChatHistory(app.getPath("userData"), workspaceId)
  );

  ipcMain.handle(
    "chat:saveHistory",
    (_event, workspaceId: number, messages: ChatMessage[]) =>
      saveChatHistory(app.getPath("userData"), workspaceId, messages)
  );

  // ── Context Builder ────────────────────────────────────────────────────────
  ipcMain.handle(
    "context:buildWorkspaceContext",
    async (_event, workspaceId: number, options?: { includeVaultDocuments?: boolean; maxTokens?: number }) => {
      const workspace = await repository.get(workspaceId);
      if (!workspace) throw new Error(`工作空间 ${workspaceId} 不存在`);
      const vaultItems = options?.includeVaultDocuments ? await vaultRepo.list() : undefined;
      return buildWorkspaceContext(workspace, { ...options, vaultItems });
    }
  );

  // ── Register extracted module handlers ─────────────────────────────────
  registerVaultHandlers(vaultRepo);

  // ── Chat Export ───────────────────────────────────────────────────────────
  ipcMain.handle(
    "chat:exportMarkdown",
    async (_event, workspaceName: string, messages: ChatMessage[]) => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: "导出 Markdown 聊天记录",
        defaultPath: `${safeFileBaseName(workspaceName)}-聊天记录.md`,
        filters: [{ name: "Markdown 文件", extensions: ["md"] }]
      });
      if (canceled || !filePath) return { canceled: true };
      await writeFile(filePath, buildChatMarkdown(workspaceName, messages), "utf-8");
      return { canceled: false, filePath };
    }
  );

  ipcMain.handle(
    "chat:exportWord",
    async (_event, workspaceName: string, messages: ChatMessage[]) => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: "导出 Word 聊天记录",
        defaultPath: `${safeFileBaseName(workspaceName)}-聊天记录.docx`,
        filters: [{ name: "Word 文档", extensions: ["docx"] }]
      });
      if (canceled || !filePath) return { canceled: true };
      await exportChatToWord(workspaceName, messages, filePath);
      return { canceled: false, filePath };
    }
  );

  ipcMain.handle(
    "chat:exportPdf",
    async (_event, workspaceName: string, messages: ChatMessage[]) => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: "导出 PDF 聊天记录",
        defaultPath: `${safeFileBaseName(workspaceName)}-聊天记录.pdf`,
        filters: [{ name: "PDF 文件", extensions: ["pdf"] }]
      });
      if (canceled || !filePath) return { canceled: true };
      await exportChatToPdf(workspaceName, messages, filePath);
      return { canceled: false, filePath };
    }
  );

  // ── Register AI handlers (extracted to ipc/aiHandlers.ts) ────────────────
  registerAiHandlers(vaultRepo);
}
