import path from "node:path";
import { app, BrowserWindow, Menu } from "electron";
import { WorkspaceRepository } from "../database/workspaceRepository";
import { VaultRepository } from "../database/vaultRepository";
import { SkillRepository } from "../database/skillRepository";
import { open as openSkillProjectRepo, close as closeSkillProjectRepo } from "../database/skillProjectRepository";
import { registerWorkspaceIpc } from "./ipc";
import { registerSkillHandlers } from "./ipc/skillHandlers";
import { registerSkillProjectHandlers } from "./ipc/skillProjectHandlers";
import { registerAiWorkspaceHandlers } from "./ipc/aiWorkspaceHandlers";
import { registerAiConversationHandlers } from "./ipc/aiConversationHandlers";
import { registerOnboardingHandlers, setUserDataPath } from "./ipc/onboardingHandlers";
import { registerBackupHandlers } from "./ipc/backupHandlers";
import { registerUpdateHandlers } from "./ipc/updateHandlers";
import { CrashLogger } from "./services/crashLogger";
import { registerCrashLogHandlers } from "./ipc/crashLogHandlers";

let mainWindow: BrowserWindow | null = null;
let repository: WorkspaceRepository | null = null;
let vaultRepository: VaultRepository | null = null;
let skillRepository: SkillRepository | null = null;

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
    width: 1180,
    height: 760,
    minWidth: 920,
    minHeight: 620,
    title: "Woden",
    icon: iconPath,
    backgroundColor: "#ffffff",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      allowRunningInsecureContent: true
    }
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  } else {
    mainWindow.loadURL("http://localhost:5173");
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function buildMenu(): void {
  Menu.setApplicationMenu(null);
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
  registerSkillHandlers(skillRepository);
  await openSkillProjectRepo();
  registerSkillProjectHandlers();
  registerAiWorkspaceHandlers();
  registerAiConversationHandlers();
  setUserDataPath(app.getPath("userData"));
  registerOnboardingHandlers();
  CrashLogger.init(app.getPath("userData"), app.getVersion());
  registerCrashLogHandlers();
  registerUpdateHandlers(app.getVersion());
  registerBackupHandlers(() => mainWindow);
  // Install global error handlers after logger is fully initialized
  CrashLogger.getInstance().installGlobalHandlers();
  buildMenu();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", async (event) => {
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
  app.quit();
});
