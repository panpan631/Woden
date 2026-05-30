import path from "node:path";
import { app, BrowserWindow, Menu } from "electron";
import { WorkspaceRepository } from "../database/workspaceRepository";
import { VaultRepository } from "../database/vaultRepository";
import { SkillRepository } from "../database/skillRepository";
import { open as openSkillProjectRepo, close as closeSkillProjectRepo } from "../database/skillProjectRepository";
import { open as openSkillCategoryRepo, close as closeSkillCategoryRepo } from "../database/skillCategoryRepository";
import { open as openAiProviderRepo, close as closeAiProviderRepo, setEncryptionFunctions, migrateLegacySettings } from "../database/aiProviderRepository";
import { encryptApiKey, decryptApiKey } from "./services/security/apiKeyStorage";
import { registerWorkspaceIpc } from "./ipc";
import { registerSkillHandlers } from "./ipc/skillHandlers";
import { registerSkillExecutionHandlers } from "./ipc/skillExecutionHandlers";
import { registerSkillProjectHandlers } from "./ipc/skillProjectHandlers";
import { registerAiProviderHandlers } from "./ipc/aiProviderHandlers";
import { registerAiWorkspaceHandlers } from "./ipc/aiWorkspaceHandlers";
import { registerAiConversationHandlers } from "./ipc/aiConversationHandlers";
import { registerOnboardingHandlers, setUserDataPath } from "./ipc/onboardingHandlers";
import { registerBackupHandlers } from "./ipc/backupHandlers";
import { registerUpdateHandlers } from "./ipc/updateHandlers";
import { CrashLogger } from "./services/crashLogger";
import { registerCrashLogHandlers } from "./ipc/crashLogHandlers";
import { getAppSettings, registerSettingsHandlers } from "./ipc/settingsHandlers";
import { getAiSettings } from "./aiSettings";
import { getActiveAiSettings } from "./aiProviderSettings";
import { initAIClient } from "./services/ai/aiClient";

let mainWindow: BrowserWindow | null = null;
let repository: WorkspaceRepository | null = null;
let vaultRepository: VaultRepository | null = null;
let skillRepository: SkillRepository | null = null;
let isQuitting = false;

function getSqlWasmPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, "sql-wasm.wasm")
    : path.join(process.cwd(), "node_modules", "sql.js", "dist", "sql-wasm.wasm");
}

function createWindow(): void {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, "build/icon.ico")
    : path.join(__dirname, "../../build/icon.ico");

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "Woden",
    icon: iconPath,
    backgroundColor: "#ffffff",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true
    }
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  } else {
    mainWindow.loadURL("http://127.0.0.1:5173");
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  mainWindow.on("close", (event) => {
    if (isQuitting || process.platform === "darwin") return;
    event.preventDefault();
    void getAppSettings().then((settings) => {
      if (settings.minimizeToTray) {
        mainWindow?.minimize();
        return;
      }
      isQuitting = true;
      app.quit();
    });
  });
}

function buildMenu(): void {
  Menu.setApplicationMenu(null);
}

// Right-click context menu for editable text inputs
function setupEditableContextMenu(win: BrowserWindow): void {
  win.webContents.on("context-menu", (_event, params) => {
    if (!params.isEditable) return;

    const { editFlags } = params;

    const template: Electron.MenuItemConstructorOptions[] = [
      { role: "cut", enabled: editFlags.canCut },
      { role: "copy", enabled: editFlags.canCopy },
      { role: "paste", enabled: editFlags.canPaste },
      { type: "separator" },
      { role: "selectAll", enabled: editFlags.canSelectAll },
    ];

    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: win });
  });
}

app.whenReady().then(async () => {
  repository = await WorkspaceRepository.open({
    dbPath: path.join(app.getPath("userData"), "workspace-drawer.sqlite"),
    wasmPath: getSqlWasmPath()
  });

  vaultRepository = await VaultRepository.open({
    dbPath: path.join(app.getPath("userData"), "workspace-drawer-vault.sqlite"),
    wasmPath: getSqlWasmPath()
  });

  skillRepository = await SkillRepository.open({
    dbPath: path.join(app.getPath("userData"), "workspace-drawer-skills.sqlite"),
    wasmPath: getSqlWasmPath()
  });

  registerWorkspaceIpc(repository, vaultRepository);
  await openSkillCategoryRepo({
    dbPath: path.join(app.getPath("userData"), "workspace-drawer-skill-categories.sqlite"),
    wasmPath: getSqlWasmPath()
  });
  registerSkillHandlers(skillRepository);
  await openSkillProjectRepo({
    dbPath: path.join(app.getPath("userData"), "workspace-drawer-skill-projects.sqlite"),
    wasmPath: getSqlWasmPath()
  });
  registerSkillProjectHandlers();
  registerSkillExecutionHandlers(vaultRepository);
  setEncryptionFunctions(encryptApiKey, decryptApiKey);
  await openAiProviderRepo({
    dbPath: path.join(app.getPath("userData"), "workspace-drawer-ai-providers.sqlite"),
    wasmPath: getSqlWasmPath()
  });
  migrateLegacySettings(await getAiSettings(app.getPath("userData")));
  registerAiProviderHandlers();
  registerAiWorkspaceHandlers();
  registerAiConversationHandlers();
  const activeSettings = await getActiveAiSettings(app.getPath("userData"));
  initAIClient(activeSettings.provider as import("../shared/ai/types").AIProvider);
  setUserDataPath(app.getPath("userData"));
  registerOnboardingHandlers();
  CrashLogger.init(app.getPath("userData"), app.getVersion());
  registerCrashLogHandlers();
  registerUpdateHandlers(app.getVersion());
  registerSettingsHandlers();
  registerBackupHandlers(() => mainWindow);
  CrashLogger.getInstance().installGlobalHandlers();
  buildMenu();
  createWindow();

  if (mainWindow) {
    setupEditableContextMenu(mainWindow);
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && isQuitting) {
    app.quit();
  }
});

app.on("before-quit", async (event) => {
  isQuitting = true;
  if (!repository && !vaultRepository && !skillRepository) {
    return;
  }

  event.preventDefault();
  const currentRepository = repository;
  const currentVaultRepository = vaultRepository;
  const currentSkillRepository = skillRepository;
  repository = null;
  vaultRepository = null;
  skillRepository = null;
  if (currentRepository) await currentRepository.close();
  if (currentVaultRepository) await currentVaultRepository.close();
  if (currentSkillRepository) await currentSkillRepository.close();
  try { closeSkillProjectRepo(); } catch {}
  try { closeSkillCategoryRepo(); } catch {}
  try { closeAiProviderRepo(); } catch {}
  app.quit();
});
