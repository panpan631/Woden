# 工作空间抽屉 (Workspace Drawer) — 产品项目文档

> **文档版本**：v9（2026-05-20）
> **状态**：开发中（dev 模式可运行，核心功能完整）
> **编码要求**：本文件和所有源码均使用 UTF-8（无 BOM），所有用户界面文本保持简体中文。
> **下次继续开发时**：先完整阅读本文档，再从「待开发功能」章节开始。

---

## 1. 产品定位

**工作空间抽屉**是一个运行在 Windows 桌面的本地项目启动器与 AI 工作台，使用 Electron + React 构建。

核心功能：

- 将每个本地开发项目封装成一个「工作空间」
- 一键启动：打开项目文件夹、浏览器链接、本地文件、执行 shell 命令
- 每个工作空间拥有独立 DeepSeek AI 对话历史和上下文
- 本地工具系统：为工作空间绑定常用命令，卡片上一键运行
- AI 聊天附件拖拽、文件内容读取（CSV、Excel、Word、PDF、代码等）
- 聊天记录导出 Markdown / Word / PDF
- 工作空间导入 / 导出 / 复制（JSON 格式），保持向后兼容

目标用户：在 Windows 上管理多个开发项目、使用 DeepSeek AI 辅助开发的程序员和产品人员。

---

## 2. 已移除的模块

以下模块已在 v5 中移除，以保持产品聚焦：

- **数据分析**（含 Word / PDF / PPT 报告导出、数据清洗、数据整理）
- **知识库**（本地 Markdown 笔记、主密码）
- **下载中心**（HTTP / GitHub / 百度网盘下载）
- **Agent 中心**（Runtime Kernel、Android Bridge、购物 Agent）
- **命令中心**（Ctrl+K 命令面板）

对应已删除的文件：

```text
renderer/DataAnalysisPage.tsx
renderer/KnowledgeBasePage.tsx
renderer/DownloadCenterPage.tsx
renderer/AgentCenter/（整个目录）
renderer/CommandPalette.tsx
main/dataAnalysis.ts
main/exportReport.ts
main/dataCleaning.ts
main/baiduNetdisk.ts
main/runtime/（整个目录）
main/adapters/（整个目录）
main/agents/（整个目录）
main/taskData/（整个目录）
shared/agentTypes.ts
shared/taskDataTypes.ts
shared/runtimeEventTypes.ts
tests/baiduNetdisk.test.ts
tests/dataCleaning.test.ts
tests/runtimeParamGuards.test.ts
tests/runtimeResultChannel.test.ts
tests/shoppingRecovery.test.ts
```

数据库中的 `knowledge_categories`、`knowledge_notes`、`command_items`、`download_tasks` 表结构保留，确保现有 SQLite 文件可正常打开，但应用不再读写这些表。

如后续重新需要上述模块，必须作为新需求重新设计和实现。

---

## 3. 技术栈

| 层级 | 技术 |
|------|------|
| 桌面框架 | Electron 42 |
| 前端框架 | React 19 + TypeScript 6 |
| 构建工具 | Vite 8 + @vitejs/plugin-react |
| 样式 | Tailwind CSS v3 |
| UI/交互 | shadcn 风格自建组件、Radix Dialog、Framer Motion |
| 图标 | lucide-react 1.16.0 |
| 数据库 | sql.js 1.14（WASM SQLite，存于 userData） |
| Excel 解析 | xlsx (SheetJS) 0.18.5 |
| Word 导出 | docx 9.6.1（仅用于聊天记录导出） |
| PDF 导出 | Electron BrowserWindow.printToPDF（仅用于聊天记录导出） |
| AI 接口 | DeepSeek OpenAI 兼容 API（原生 fetch） |
| 进程通信 | Electron contextBridge + ipcMain/ipcRenderer |
| API 密钥加密 | Electron safeStorage（自动降级为明文） |
| 测试框架 | vitest 4 |
| 打包工具 | electron-builder（当前不打包，仅 dev 模式） |

开发启动命令：

```bash
npm run dev
```

验证命令：

```bash
npm install
npx tsc -p tsconfig.node.json
npx tsc -p tsconfig.json --noEmit
npx vitest run
```

---

## 4. 新增功能 (v8)

### 4.1 AI Context Auto Injection

```ts
import { buildWorkspaceContext } from "../shared/ai/contextBuilder";

const built = buildWorkspaceContext(workspace, {
  vaultItems: relevantDocs,  // optional Knowledge Vault documents
  maxTokens: 4000,           // optional token limit
});

// built.prompt          → unified system prompt string
// built.estimatedTokens → rough token count
// built.sections        → per-section breakdown [{ name, chars }]
```

**输入来源**：
- 工作空间名称、描述、项目路径
- 启动 URL（自动分类 GitHub/Linear/Notion 等 ~40 个已知服务）
- 附加文件列表
- 本地工具列表（含类型和目标路径）
- 用户输入的 AI 上下文
- 知识库相关文档（带摘要截断）

**安全特性**：
- 确定性输出（相同输入 = 相同输出）
- Token 安全截断（保留最优先 section）
- 纯函数，无副作用

### 4.2 Link & Attachment Auto Parsing

**URL 解析** (`main/services/urlParser.ts`)：
- 检测消息中的 URL
- GitHub 仓库 / Issue / PR
- Notion / Figma
- 通用网页（尝试提取元数据）
- 超时保护（5 秒）
- 大小限制

**文件解析** (`main/services/fileParser.ts`)：
- txt / md / json → 纯文本读取
- csv → CSV 解析
- xlsx → SheetJS 解析
- pdf → PDF 文本提取
- docx → Word 文档解析
- 大小限制（10 MB）
- 优雅错误处理（格式不支持、解析失败等）

### 4.3 Workspace Card Visual Upgrade

`renderer/components/WorkspaceCard.tsx` — Premium card 设计：

- 图标（lucide-react）
- 工作空间名称 + 描述
- 上次更新时间（相对时间）
- 标签（tags）
- 工具数量 badge
- AI 上下文 badge
- 6 个快捷操作：Launch / AI / Edit / Duplicate / Export / Delete
- 圆角 + 阴影 + 悬停动画
- 键盘无障碍

### 4.4 Knowledge Vault

**数据模型** (`shared/types.ts`):
```ts
interface VaultItem {
  id: string;
  title: string;
  type: "file" | "url" | "note";
  pathOrUrl: string;
  tags: string[];
  extractedText: string;
  createdAt: string;
  updatedAt: string;
}

interface VaultSearchResult {
  item: VaultItem;
  snippet: string;
  score: number;
}
```

**持久化** (`database/vaultRepository.ts`)：
- SQLite 表 `vault_items`
- 异步工厂 `VaultRepository.open()`
- CRUD：create / get / update / delete / list
- 搜索：search (全文) / searchByTag

**索引服务** (`main/services/vaultIndexer.ts`)：
- 文件内容索引
- 文本提取 + 标签

**UI** (`renderer/KnowledgeVaultPage.tsx`)：
- 左侧导航「知识库」
- 搜索框
- 标签过滤
- 添加文件 / URL / 文件夹
- 删除
- 预览窗格
- "Ask AI" 按钮

### 4.5 macOS Compatibility Preparation

**平台抽象** (`main/platform/`)：
- `main/platform/index.ts` — 平台检测 + 导出
- `main/platform/windows/` — Windows 实现
- `main/platform/macos/` — macOS 实现（存根）
- `main/platform/linux/` — Linux 实现（存根）

**适配模块**：
- `appScanner.ts` — 已安装应用扫描
- `shellExecutor.ts` — Shell 命令执行
- Windows 特有逻辑（注册表）已隔离

**IPC 注册**：
- `vault:list`, `vault:get`, `vault:create`, `vault:update`, `vault:delete`
- `vault:search`, `vault:searchByTag`
- `vault:addFile`, `vault:addFolder`, `vault:addUrl`

---

## 5. 目录结构

```text
WorkspaceDrawer/
├── main/                        # Electron 主进程
│   ├── index.ts                 # app 生命周期、窗口创建、菜单、数据库打开
│   ├── ipc.ts                   # IPC 注册编排（~40行，仅编排，处理器已分离）
│   ├── ipc/
│   │   ├── aiHandlers.ts             # AI IPC 处理器（发送/流式/会话管理）
│   │   ├── vaultHandlers.ts          # 知识库 IPC 处理器（CRUD/搜索）
│   │   ├── aiWorkspaceHandlers.ts    # AI 工作台窗口 IPC 处理器
│   │   └── aiConversationHandlers.ts # 对话持久化 IPC 通道（10 个通道，Phase 2-D-1）
│   ├── launchWorkspace.ts       # 工作空间启动逻辑
│   ├── deepseek.ts              # DeepSeek 调用
│   ├── aiSettings.ts            # AI 设置读写和 safeStorage 加密
│   ├── chatHistory.ts           # 聊天记录 JSON 存储
│   ├── exportChat.ts            # AI 聊天记录 Markdown / Word / PDF 导出
│   ├── platform/                # NEW v8 — 平台抽象层
│   │   ├── index.ts             # 平台检测 + 统一导出
│   │   ├── windows/             # Windows 实现
│   │   │   ├── appScanner.ts    # 已安装应用扫描器（Win32 / PowerShell）
│   │   │   └── shellExecutor.ts # Shell 命令执行
│   │   ├── macos/               # macOS 存根（未来扩展）
│   │   │   ├── appScanner.ts
│   │   │   └── shellExecutor.ts
│   │   └── linux/               # Linux 存根（未来扩展）
│   │       ├── appScanner.ts
│   │       └── shellExecutor.ts
│   └── services/
│       ├── toolRunner.ts        # 依赖注入式多类型工具执行服务
│       ├── urlParser.ts         # NEW v8 — URL 自动解析（GitHub/Notion/Figma/通用）
│       ├── fileParser.ts        # NEW v8 — 本地文件内容提取（txt/md/json/csv/xlsx/pdf/docx）
│       └── vaultIndexer.ts      # NEW v8 — 知识库全文索引服务
├── preload/
│   └── index.ts                 # contextBridge 暴露 WorkspaceApi（含 vault 方法）
├── renderer/
│   ├── App.tsx                  # 应用状态、侧边栏、路由（含知识库页面）
│   ├── WorkspaceFormPage.tsx    # 工作空间表单（5 步向导）
│   ├── workspaceForm.ts         # 表单状态类型 + 转换函数
│   ├── AiChatPage.tsx           # AI 对话页、工作空间上下文注入、附件拖拽、聊天导出
│   ├── AIWorkspaceWindow.tsx    # NEW v9 — 独立 AI 工作台窗口（流式对话）
│   ├── KnowledgeVaultPage.tsx   # v9 — 知识库页面（~190行，状态+IPC编排）
│   ├── SettingsPage.tsx         # AI 设置页
│   ├── components/
│   │   ├── ui/                  # shadcn 风格基础组件
│   │   │   └── card.tsx         # NEW v8 — Premium Card 组件
│   │   ├── vault/               # v9 — 知识库子组件
│   │   │   ├── ContentPreview.tsx     # 内容预览
│   │   │   ├── NoteEditor.tsx         # 笔记编辑器
│   │   │   ├── TagInput.tsx           # 标签输入
│   │   │   ├── TagEditorDialog.tsx    # 标签编辑对话框
│   │   │   ├── AddItemDialog.tsx      # 添加文件/URL/笔记对话框
│   │   │   ├── VaultSearchResults.tsx # 搜索结果
│   │   │   ├── VaultItemList.tsx      # 条目列表
│   │   │   ├── highlightText.tsx      # 文本高亮组件
│   │   │   └── vaultUtils.tsx         # 工具函数
│   │   ├── ToolBuilder.tsx      # 可视化工具构建器（类型选择 + 浏览按钮）
│   │   ├── WorkspaceCard.tsx    # v8 — 视觉升级版（Linear/Raycast 风格）
│   │   └── WorkspaceContextPanel.tsx  # 可折叠 AI 上下文面板（AI 聊天页）
│   └── styles.css               # Tailwind 全局样式
├── database/
│   ├── workspaceRepository.ts   # sql.js 仓储、迁移（workspaces 表）
│   └── vaultRepository.ts       # NEW v8 — 知识库 SQLite 仓储（CRUD + 全文搜索）
├── shared/
│   ├── types.ts                 # 主进程/渲染进程共享类型 + VaultItem + WorkspaceApi（含 vault 方法）
│   ├── validation.ts            # WorkspaceInput 校验 + normalizeTools（兼容旧格式）
│   ├── ai/
│   │   ├── enrichUrls.ts        # 纯函数：已知服务 URL 分类（~40 个服务）
│   │   ├── buildWorkspacePrompt.ts  # 纯函数：组装结构化系统 Prompt
│   │   └── contextBuilder.ts    # NEW v8 — buildWorkspaceContext() 统一上下文构建器
│   ├── pdf-parse.d.ts           # NEW v8 — pdf-parse 类型声明
│   ├── mammoth.d.ts             # NEW v8 — mammoth 类型声明
│   └── electron-api.d.ts        # window.workspace 类型声明
├── tests/
│   ├── setup.ts                 # NEW v8 — Vitest 全局设置（framer-motion mock）
│   ├── WorkspaceCard.test.tsx   # NEW v8 — 组件测试（18 个用例）
│   ├── contextBuilder.test.ts   # NEW v8 — 上下文构建器测试（16 个用例）
│   ├── urlParser.test.ts        # NEW v8 — URL 解析器测试（17 个用例）
│   ├── fileParser.test.ts       # NEW v8 — 文件解析器测试
│   ├── vaultRepository.test.ts  # NEW v8 — 知识库仓储测试（19 个用例）
│   ├── aiClient.test.ts         # NEW v9 — AI Client 测试（14 个用例）
│   ├── aiWorkspaceWindow.test.ts # NEW v9 — AI 工作台窗口测试（18 个用例）
│   ├── workspaceValidation.test.ts
│   ├── workspaceRepository.test.ts
│   ├── workspaceForm.test.ts
│   ├── launchWorkspace.test.ts
│   ├── enrichUrls.test.ts
│   ├── buildWorkspacePrompt.test.ts
│   ├── toolRunner.test.ts
│   ├── toolValidator.test.ts    # v9 — 工具验证器测试（28 个用例）
│   ├── appSearchAliases.test.ts
│   ├── appSearchRanker.test.ts
│   ├── installedAppsCache.test.ts
│   ├── installedAppsScanner.test.ts
│   └── windowsRegistryApps.test.ts
└── PRODUCT.md                   # 本文档
```

---

## 6. 数据模型

```ts
// v7 — 新增 WorkspaceToolType 和重构的 WorkspaceTool
type WorkspaceToolType =
  | "app"      // 打开应用程序
  | "file"     // 用默认程序打开文件
  | "folder"   // 在资源管理器打开文件夹
  | "url"      // 在浏览器中打开 URL
  | "script"   // 运行脚本文件（.bat / .sh）
  | "command"; // 执行原始 shell 命令

interface WorkspaceTool {
  id: string;           // 稳定唯一 ID（工具运行通过 ID 查找）
  name: string;
  type: WorkspaceToolType;
  target: string;       // 路径 | URL | 命令字符串
  args?: string[];
  createdAt: string;
}

// 向后兼容：旧格式 {name, command} 在 DB 读取和 JSON 导入时
// 由 normalizeTools() 自动迁移为 {id, type:"command", target:command, ...}

interface WorkspaceInput {
  name: string;
  description: string;
  /** 工作空间根目录。用于启动、工具 cwd 和 AI 上下文。 */
  projectFolder: string;
  openProjectFolderOnLaunch: boolean;
  commands: string[];
  urls: string[];
  files: string[];
  aiContext: string;
  tools: WorkspaceTool[];
}

interface Workspace extends WorkspaceInput {
  id: number;
  createdAt: string;
  updatedAt: string;
}

interface WorkspaceArchive {
  workspace: Workspace;
  chatHistory: ChatMessage[];
  exportedAt: string;
}

interface FileReadResult {
  name: string;
  path: string;
  type: "text" | "data" | "unsupported";
  content: string;
}
```

---

## 7. SQLite 持久化

数据库由 `WorkspaceRepository` 管理，使用 `sql.js` 导出到 `userData` 下的 SQLite 文件。

**活跃表**：

- `workspaces`：工作空间配置（核心）

**保留但不使用的表**（向后兼容旧 DB 文件）：

- `knowledge_categories`
- `knowledge_notes`
- `command_items`
- `download_tasks`
- `app_key_values`

AI 设置由 `main/aiSettings.ts` 管理（`userData/ai-settings.json`）。
聊天记录按 `userData/chat-{workspaceId}.json` 存储。

---

## 8. IPC / preload API

所有前端能力通过 `window.workspace` 暴露，类型定义在 `shared/types.ts` 的 `WorkspaceApi`。

| 分组 | 方法 |
|------|------|
| 工作空间 CRUD | `list / get / create / update / delete` |
| 启动与工具 | `launch / runTool` |
| 导入/导出/归档 | `exportWorkspace / importWorkspace / getWorkspaceArchive` |
| 文件选择 | `pickFolder / pickFiles / getPathForFile / readFileForAi` |
| AI 设置 | `getAiSettings / saveAiSettings / sendAiMessage` |
| 聊天历史 | `getChatHistory / saveChatHistory` |
| 聊天导出 | `exportChatMarkdown / exportChatWord / exportChatPdf` |

新增 IPC 时必须同步更新：

1. `shared/types.ts`
2. `preload/index.ts`
3. `main/ipc.ts`

---

## 9. 页面与导航

侧边栏（简化后）：

```
顶部：
  品牌 Logo + 工作空间抽屉
  [新建工作空间]
  [导入 JSON]
  搜索框

中部：
  工作空间列表（可点击进入编辑）

底部导航：
  工作空间（主页）
  设置
```

`ViewMode`：

```ts
type ViewMode = "list" | "create" | "edit" | "ai-chat" | "settings";
```

---

## 10. 已实现功能

### 9.1 工作空间管理

- 创建、编辑、删除、复制工作空间
- 删除前 Radix Dialog 确认，提示会同时删除配置、聊天记录、工具
- 搜索工作空间（名称 + 描述）
- 导入/导出 JSON，兼容旧字段缺失
- 字段：名称、描述、项目文件夹、URL、文件、启动命令、AI 上下文、本地工具
- 编辑表单为 5 步向导：基本信息 → 项目路径 → 启动资源 → 本地工具 → AI 上下文
- 向导支持步骤间前进/后退，已完成步骤可点击快速跳回，名称必填校验
- Linear 风格 UI：白色背景面板、细边框、宽松间距、单色主调

### 9.2 一键启动和本地工具

- 启动时可自动打开项目文件夹
- 打开配置的 URL（默认浏览器）和本地文件
- 依次执行 shell 命令
- 工作空间卡片可直接运行本地工具，输出以通知显示
- **v7 工具系统升级**：
  - 支持 6 种工具类型（程序 / 文件 / 文件夹 / 网址 / 脚本 / 命令）
  - 可视化工具构建器：类型选择器 + 名称 + 目标（含浏览按钮）
  - 卡片工具 pill 显示类型图标，`title` 显示完整目标路径
  - 工具通过稳定 `id` 运行，不依赖名称（名称可修改）
  - 旧格式 `{name, command}` 工具自动迁移，无需用户操作

### 9.3 AI 助手

- 每个工作空间独立聊天历史（`userData/chat-{id}.json`）
- 支持快捷问题（总结项目、下一步计划、生成 README、列出待办）
- 支持新建对话、清空、删除单条消息、复制回答
- 支持拖拽附件：Excel、CSV、PDF、Word、PPT、图片、Markdown、文本/代码
- 发送时自动读取可解析文件内容加入上下文
- 支持导出聊天记录为 Markdown、Word、PDF
- API Key 缺失时显示中文提示和「前往设置」按钮
- **v7 AI 上下文注入**：
  - 每次发送消息时，系统 Prompt 由 `buildWorkspacePrompt()` 自动组装
  - 包含工作空间名称、描述、项目路径、关联链接（含服务标签）、文件、工具、AI 备注
  - URL 自动识别 ~40 个已知服务（GitHub、DeepSeek、Notion 等），显示中文分类
  - 可折叠「AI 可见上下文」面板（`WorkspaceContextPanel`），让用户直观看到 AI 获取了哪些信息

支持的附件格式及处理方式：

| 格式 | 处理方式 |
|------|---------|
| .csv | 解析行列，发送数据摘要 |
| .xlsx / .xls / .xlsm / .et / .ett | SheetJS 解析，发送数据摘要 |
| .docx | 解析 word/document.xml，提取正文 |
| .pptx | 解析 ppt/slides/*.xml，提取文字 |
| .pdf | 提取 Tj 命令文本（可复制 PDF） |
| .txt / .md / .json / .ts / .js 等 | 直接读取，截断至 30,000 字符 |
| 图片 | 提示无法读取像素内容 |

### 9.4 设置页

- DeepSeek API Key 保存和 safeStorage 加密
- Base URL、Model 配置
- 显示/隐藏 API Key
- 复制 API Key
- 测试连接
- 恢复默认

---

## 11. 测试覆盖

当前测试文件（24 个，349 个测试全部通过）：

```text
tests/
├── setup.ts                                 ← v8：Vitest 全局设置
├── aiConversationRepository.test.ts         ← NEW v9 Phase 2-D-1：对话持久化（43 个用例）
├── aiClient.test.ts                         ← v9：AI Client 测试（18 个用例）
├── aiWorkspaceWindow.test.ts                ← v9：AI 工作台窗口测试（18 个用例）
├── WorkspaceCard.test.tsx                   ← v8：组件测试（18 个用例）
├── contextBuilder.test.ts                   ← v8：上下文构建器测试（16 个用例）
├── urlParser.test.ts                        ← v8：URL 解析器测试（17 个用例）
├── fileParser.test.ts                       ← v8：文件解析器测试（19 个用例）
├── vaultRepository.test.ts                  ← v8：知识库仓储测试（19 个用例）
├── enrichUrls.test.ts                       ← v7：URL 分类函数（12 个用例）
├── buildWorkspacePrompt.test.ts             ← v7：系统 Prompt 组装（12 个用例）
├── toolRunner.test.ts                       ← v7：工具执行服务（12 个用例）
├── toolValidator.test.ts                    ← v9：工具验证器（28 个用例）
├── VaultComponents.test.tsx                 ← v9：知识库子组件（9 个用例）
├── appSearchAliases.test.ts                 ← 应用别名搜索（24 个用例）
├── appSearchRanker.test.ts                  ← 应用排名（22 个用例）
├── installedAppsCache.test.ts               ← 应用缓存（16 个用例）
├── installedAppsScanner.test.ts             ← 应用扫描（11 个用例）
├── windowsRegistryApps.test.ts              ← 注册表应用（11 个用例）
├── workspaceValidation.test.ts              ← 工作空间校验（3 个用例）
├── workspaceRepository.test.ts              ← 工作空间仓储（3 个用例）
├── workspaceForm.test.ts                    ← 表单逻辑（3 个用例）
├── launchWorkspace.test.ts                  ← 启动逻辑（5 个用例）
├── deepseekCompat.test.ts                   ← DeepSeek 兼容性（5 个用例）
├── ipcRegistration.test.ts                  ← IPC 注册验证（5 个用例）
```

当前验证结果（2026-05-20 v9 Phase 2-D-1）：

- `npx tsc -p tsconfig.node.json --noEmit` ✅ 通过
- `npx tsc -p tsconfig.json --noEmit` ✅ 通过
- `npx vitest run` ✅ 通过：24/24 测试文件，349 个测试通过（+43 从 306 基线）
- `npm run dev` ✅ 烟测通过

---

## 12. 待开发功能

### P1 — AI 体验增强

1. **聊天会话化**
   - 当前每个工作空间一个全量历史文件
   - 可按 session 存储，支持会话列表和切换

3. **工作空间 AI 上下文增强**
   - 当前 AI 上下文为纯文本输入
   - 可支持从项目文件夹自动生成上下文摘要

### P2 — 工作空间增强

1. **工作空间标签/分组**
   - 为 Workspace 增加 tags 字段
   - 侧边栏按标签筛选

2. **卡片 URL 快速打开**
   - 当前只显示 URL 数量
   - 可展示前几个 URL 快捷按钮

3. **命令运行非阻塞**
   - 当前 `launchWorkspace` 等待每条命令退出
   - 对于长期运行的 dev server 应改为非阻塞后台执行

### P3 — 桌面体验

1. **系统托盘**
   - 关闭窗口最小化到托盘
   - 托盘菜单列出最近工作空间

2. **全局快捷键**
   - 如 `Ctrl+Shift+W` 呼出/隐藏窗口

---

## 13. 开发约束

- 不重建项目
- 不删除现有用户工作空间数据
- 不打包应用，除非明确要求
- 修改源码时使用 UTF-8 无 BOM
- 所有用户界面文本使用简体中文
- 新增 IPC 必须同步更新 `shared/types.ts`、`preload/index.ts`、`main/ipc.ts`
- 新增持久化字段必须同步更新仓储、迁移、测试
- 保持向后兼容，不破坏已有用户数据
- UI 使用 Tailwind，延续现有 shadcn 风格组件

---

## 14. 版本历史摘要

| 版本 | 日期 | 主要变更 |
|------|------|----------|
| v1 | 2026-05 初 | 初始版本：工作空间 CRUD、启动、导入/导出/复制、中文 UI、中文菜单 |
| v2 | 2026-05 中 | 增加 DeepSeek AI 助手、本地工具系统、AI 设置、聊天历史 |
| v3 | 2026-05-17 | 增加数据分析 HTML 报告、AI 结论，修复 AI 聊天渲染崩溃 |
| v4 | 2026-05-19 | 增加知识库、下载中心、百度网盘、命令中心、聊天导出、数据清洗/整理、Word/PDF/PPT 报告、Agent OS Runtime |
| v5 | 2026-05-19 | **聚焦重构**：移除数据分析、知识库、下载中心、Agent 中心、命令中心，保留核心工作空间管理 + AI 助手 + 本地工具 + 设置；清理全部相关代码、类型、测试 |
| v6 | 2026-05-19 | **UI 重设计**：Linear 风格设计系统（白色面板、细边框、宽松间距、单色调）；WorkspaceFormPage 改为 5 步向导（WizardStepper + 步骤内容组件 + 步进导航 + 名称校验）；工作空间卡片拆分主操作区与次操作 footer；全局细滚动条；修复 SettingsPage 过期文案 |
| v8 | 2026-05-19 | **AI Workspace OS 里程碑**：`buildWorkspaceContext()` 统一系统 Prompt（含名称、描述、路径、URL、文件、工具、AI 上下文、知识库）；`urlParser.ts` URL 自动解析（GitHub/Notion/Figma/通用网页）；`fileParser.ts` 附件内容提取（txt/md/json/csv/xlsx/pdf/docx）；WorkspaceCard 视觉升级（Linear/Raycast 风格）；Knowledge Vault（知识库 CRUD、全文搜索、SQLite 持久化）；macOS 平台抽象层（adapter 模式）；228 个测试全部通过 ✅ |
| v9 Phase 2-B | 2026-05-19 | **Knowledge Vault Usability**：真实文件名、内容预览、笔记编辑、搜索高亮、重新读取、删除确认、Ask AI集成、标签UX、仓储增强 |
| v9 Phase 2-C-0 | 2026-05-19 | **AI Provider Abstraction**：共享AI类型、AIClient单例、DeepSeek Provider（含SSE流式）、AIProviderError、上下文管理器、AI IPC处理器 |
| v9 Phase 2-C-1 | 2026-05-19 | **Independent AI Workspace Window**：独立AI工作台窗口、工作区感知、流式对话、文件附件拾取、上下文构建 |
| v9 Phase 2-D-0 | 2026-05-19 | **Sidebar AI Workspace Entry**：侧边栏"AI工作台"入口、无工作区模式、窗口单例、会话隔离 |
| v9 Phase 2-D-0.5 | 2026-05-19 | **AI and Architecture Stabilization**：sendDeepSeekMessage迁移至AIClient、流式输出接线、KnowledgeVaultPage拆分(~190行)、IPC清理(~40行)、283测试通过 ✅ |
| v9 Phase 2-D-1 | 2026-05-20 | **Conversation Persistence**：SQLite对话持久化、多会话支持、工作空间作用域隔离、最后活跃恢复、对话列表侧边栏、43个新增测试、349测试通过 ✅ |

---

本文档随代码同步更新。每次会话结束前如有产品能力变化，应更新版本号、已实现功能、待开发功能和测试状态。
