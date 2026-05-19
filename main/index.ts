import path from "node:path";
import { app, BrowserWindow, Menu } from "electron";
import { WorkspaceRepository } from "../database/workspaceRepository";
import { VaultRepository } from "../database/vaultRepository";
import { registerWorkspaceIpc } from "./ipc";
import { registerAiWorkspaceHandlers } from "./ipc/aiWorkspaceHandlers";
import { registerAiConversationHandlers } from "./ipc/aiConversationHandlers";
import { registerOnboardingHandlers, setUserDataPath } from "./ipc/onboardingHandlers";

let mainWindow: BrowserWindow | null = null;
let repository: WorkspaceRepository | null = null;
let vaultRepository: VaultRepository | null = null;

function getSqlWasmPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, "sql-wasm.wasm")
    : path.join(process.cwd(), "node_modules", "sql.js", "dist", "sql-wasm.wasm");
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 920,
    minHeight: 620,
    title: "Workspace Drawer",
    backgroundColor: "#f8fafc",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  } else {
    mainWindow.loadURL("http://127.0.0.1:5173");
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function buildMenu(): void {
  type MenuItem = Electron.MenuItemConstructorOptions;

  const separator: MenuItem = { type: "separator" };

  // macOS puts an extra "app name" menu first; keep it tidy on other platforms
  const macAppMenu: MenuItem[] =
    process.platform === "darwin"
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about", label: `关于 ${app.name}` },
              separator,
              { role: "services", label: "服务" },
              separator,
              { role: "hide", label: `隐藏 ${app.name}` },
              { role: "hideOthers", label: "隐藏其他" },
              { role: "unhide", label: "全部显示" },
              separator,
              { role: "quit", label: `退出 ${app.name}` }
            ]
          }
        ]
      : [];

  const template: MenuItem[] = [
    ...macAppMenu,

    // 文件
    {
      label: "文件",
      submenu: [
        process.platform === "darwin"
          ? { role: "close", label: "关闭窗口" }
          : { role: "quit", label: "退出" }
      ]
    },

    // 编辑
    {
      label: "编辑",
      submenu: [
        { role: "undo", label: "撤销" },
        { role: "redo", label: "重做" },
        separator,
        { role: "cut", label: "剪切" },
        { role: "copy", label: "复制" },
        { role: "paste", label: "粘贴" },
        { role: "delete", label: "删除" },
        separator,
        { role: "selectAll", label: "全选" }
      ]
    },

    // 视图
    {
      label: "视图",
      submenu: [
        { role: "reload", label: "重新加载" },
        { role: "forceReload", label: "强制重新加载" },
        separator,
        { role: "resetZoom", label: "重置缩放" },
        { role: "zoomIn", label: "放大" },
        { role: "zoomOut", label: "缩小" },
        separator,
        { role: "togglefullscreen", label: "切换全屏" }
      ]
    },

    // 窗口
    {
      label: "窗口",
      role: "windowMenu",
      submenu: [
        { role: "minimize", label: "最小化" },
        { role: "zoom", label: "缩放" },
        ...(process.platform === "darwin"
          ? [separator, { role: "front" as const, label: "全部置于顶层" }]
          : [{ role: "close" as const, label: "关闭" }])
      ]
    },

    // 帮助
    {
      label: "帮助",
      role: "help",
      submenu: [
        {
          label: "关于 工作空间抽屉",
          click: () => {
            void app.showAboutPanel();
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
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

  registerWorkspaceIpc(repository, vaultRepository);
  registerAiWorkspaceHandlers();
  registerAiConversationHandlers();
  setUserDataPath(app.getPath("userData"));
  registerOnboardingHandlers();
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
  if (!repository && !vaultRepository) {
    return;
  }

  event.preventDefault();
  const currentRepository = repository;
  const currentVaultRepository = vaultRepository;
  repository = null;
  vaultRepository = null;
  if (currentRepository) await currentRepository.close();
  if (currentVaultRepository) await currentVaultRepository.close();
  app.quit();
});
