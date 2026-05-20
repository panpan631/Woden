# Woden — Project Status

> **Version**: v9 Phase Skill-1 completed (2026-05-20)
> **Validation**: TypeScript clean ✅ | Tests 566/566 passing ✅

---

## 1. Completed Features

### Phase 1 — Foundation (v1–v5)
- [x] Workspace CRUD (create, read, update, delete, duplicate)
- [x] Workspace JSON import/export (backward compatible)
- [x] One-click launch: project folder, URLs, files, shell commands
- [x] DeepSeek AI assistant per workspace (independent chat history)
- [x] AI settings (API key, base URL, model, safeStorage encryption)
- [x] Local tools system (app/file/folder/url/script/command)
- [x] Wizard form (5-step: basic → path → resources → tools → AI context)
- [x] Chat history export (Markdown / Word / PDF)
- [x] Linear-style UI design system

### Phase 2-A — AI Workspace OS Milestone (v8–v9)
- [x] **AI Context Builder** — `buildWorkspaceContext()` with token-safe truncation and Knowledge Vault injection. Deterministic pure function.
- [x] **Link & Attachment Parsing** — URL auto-detection (GitHub/Notion/Figma/generic), file content extraction (txt/md/json/csv/xlsx/pdf/docx) with size limits and timeouts.
- [x] **Knowledge Vault** — SQLite-backed document repository with CRUD, full-text search, tag management, and AI retrieval context injection. Complete UI with search, filter, preview, and "Ask AI".
- [x] **Platform Abstraction** — Strategy pattern for Windows/macOS/Linux. AppScanner and ShellExecutor interfaces with platform-specific implementations. All Windows logic gated behind adapters.
- [x] **Architecture Stabilization** — No circular dependencies, all files within size guidelines, strict boundary enforcement.
- [x] **Context Budget Manager** — Priority-based section budgeting. Each section has priority (1–9, 1=highest). Critical sections have minBudget guarantee. Output includes `includedSources`, `omittedSources`, `truncationWarnings`.
- [x] **Workspace Card Compact Layout** — High-density design: p-3 padding, tighter gaps, icon-only action buttons, compact badges, responsive layout. 18 component tests verifying all states.

### Phase 2-B — Knowledge Vault Usability (v9)
- [x] **Real File Names** — File title defaults to basename (e.g. `report.pdf`). File extension preserved. Absolute path stored separately in `sourcePath`.
- [x] **Content Preview** — Parsed text content displayed with truncation at 5,000 characters. Clear error messages for missing parser dependencies (pdf-parse, mammoth).
- [x] **Note Creation & Editing** — Full note editor with title, content, and tag editing. Save/Cancel buttons. Ctrl/Cmd + S keyboard shortcut. Unsaved changes warning before switching items.
- [x] **Search UX** — Search across title, tags, and content with highlighted matches. Result count displayed. Empty state with instructions on how to add files, URLs, and notes.
- [x] **Reparse File** — "重新读取" action for file items. Re-runs fileParser, updates stored content and `updatedAt` timestamp. Success/failure feedback.
- [x] **Delete Confirmation** — `window.confirm` with item title before deletion. "确定要删除「xxx」吗？此操作不可恢复。"
- [x] **Ask AI Integration** — "AI 分析" button injects title, tags, and full content into AI context. Reuses existing workspace AI assistant via `sendDeepSeekMessage`. Response displayed in preview pane.
- [x] **Tag UX** — Tags edited as comma-separated values. Normalization: trim whitespace, remove empty values, deduplicate case-insensitively. Clicking a tag filters results.
- [x] **Repository Enhancements** — `reparseFile()`, `updateContent()`, `listTags()`, `searchByTag()` added to VaultRepository. All SQL remains inside repository boundary.

### Phase 2-C-0 — AI Provider Abstraction (v9)
- [x] **Shared AI Types** — `AIMessage`, `AIOptions`, `AIResponse`, `AIStreamChunk`, `AIErrorCode`, `AIErrorInfo`, `AIProvider` union type, `AIProviderInterface` contract. All framework-agnostic, no Node.js/Electron imports.
- [x] **AIClient** — Singleton client with `send()`, `ask()` and `stream()` methods. Provider registry with lazy-loaded factory pattern. Falls back to `send()` if streaming not supported.
- [x] **AIProviderError** — Typed error class with `code`, `message`, and `statusCode`. Serialisable `toInfo()` method.
- [x] **DeepSeek Provider** — Full `DeepSeekProvider` implementation: send, ask, and streaming via SSE. Error code mapping (RATE_LIMIT, CONTEXT_TOO_LONG, AUTH_ERROR, PROVIDER_ERROR). Retry logic for rate limits.
- [x] **Context Manager** — `AIContextManager` with session CRUD, message operations, auto-trimming, and singleton management. Sessions keyed by workspace or vault item.
- [x] **AI IPC Handlers** — Thin delegation layer (1–5 lines per handler). All handlers for `ai:sendChatMessage`, `ai:ask`, `ai:createSession`, `ai:addMessage`, `ai:getMessages`, `vault:askAi`, etc.

### Phase 2-D-1: Conversation Persistence (v9)
- [x] **SQLite Conversation Repository** — `database/aiConversationRepository.ts` with full CRUD for conversations and messages. Separate `ai_conversations` and `ai_conversation_messages` tables with foreign key cascade. Indexes for workspaceId, lastOpenedAt, conversationId, and createdAt.
- [x] **Multi-Conversation Support** — Create, rename, and delete conversations with workspace scoping. Workspace-less conversations (workspaceId=null) isolated from workspace-scoped ones.
- [x] **Message Persistence** — Auto-save user messages on send and assistant messages on stream complete/stop. Messages ordered by createdAt ASC with conversation timestamp bumping.
- [x] **Last Active Restore** — `getLastActiveConversation()` and `touchConversation()` enable restoring the most recent conversation on window open.
- [x] **IPC Handlers** — 10 thin IPC channels (`conversation:list/get/create/updateTitle/delete/listMessages/addMessage/deleteMessages/getLastActive/touch`) in `main/ipc/aiConversationHandlers.ts`. No business logic in handlers.
- [x] **Preload API** — Exposed via `window.workspace.aiConversations.*`. All 10 methods available to renderer. No Electron/Node/database logic in renderer.
- [x] **Shared Types** — `AIConversation`, `AIConversationMessage`, `AIConversationCreateInput`, `AIConversationUpdateInput`, `AIConversationApi` in `shared/types.ts`. No Node/Electron imports.
- [x] **Auto-Title Generation** — Pure function in renderer: first 40 characters of first user message. No IPC call needed.
- [x] **AI Workspace UI** — Conversation sidebar with list, "新建对话" button, rename (inline/dialog), delete with confirmation dialog, active conversation highlight, empty state.
- [x] **Workspace Scoping** — Opening from Workspace Card shows conversations for that workspace. Opening from sidebar "AI 工作台" shows workspace-less conversations.
- [x] **Conversation Persistence Tests** — 43 tests covering repository CRUD, messages, scoping, auto-title, IPC delegation, and UI state logic.

### Phase 2-D-2: Token and Cost Tracking (v9)
- [x] **Pure Function Cost Calculator** — `shared/ai/costCalculator.ts` with `calculateCost()`, `formatCost()`, `formatTokenCount()`. No Node.js/Electron imports.
- [x] **Model Pricing** — `shared/ai/modelPricing.ts` extended with `ModelPricing` interface and `DEFAULT_MODEL_PRICING` for DeepSeek (input: 0.14/1M, output: 0.28/1M). Unknown models fall back to DeepSeek defaults.
- [x] **Shared Types** — `TokenUsage`, `ConversationUsageSummary` interfaces added. `AIConversationMessage` extended with optional `promptTokens`, `completionTokens`, `totalTokens`, `estimatedCostUsd`. `AIConversation` extended with `totalPromptTokens`, `totalCompletionTokens`, `totalTokens`, `totalCostUsd`.
- [x] **Database Migration** — Safe `ALTER TABLE` migrations for `ai_conversation_messages` (4 nullable columns) and `ai_conversations` (4 aggregate columns with defaults). Existing data preserved.
- [x] **Repository Aggregation** — `recalculateConversationUsage()` and `getConversationUsage()` with SQL `SUM(COALESCE(...))`. Aggregation recalculated on message add and delete.
- [x] **IPC Channel** — `conversation:getUsageSummary` thin handler (3 lines) delegates to repository.
- [x] **Preload API** — `aiConversations.getUsageSummary(conversationId)` exposed via contextBridge.
- [x] **UI Usage Display** — Assistant message footer shows `{tokens} tokens · ${cost}` when usage available. Conversation summary shows `累计 {tokens} tokens · ${cost}` near header. Zero aggregates hidden.
- [x] **Cost Calculator Tests** — 20 tests covering correct DeepSeek cost calculation, zero tokens, null usage, formatTokenCount, formatCost, and missing usage fields.
- [x] **Model Pricing Tests** — 14 tests covering DeepSeek defaults, unknown model fallback, unknown provider fallback.
- [x] **Repository Usage Tests** — Extended with coverage for usage field persistence, aggregation, null treatment, and recalculation on delete.

### Phase 2-D-3: Model Switching (v9)
- [x] **Model Catalog** — `shared/ai/modelCatalog.ts` with `AIProviderId`, `AIModelOption`, `DEEPSEEK_MODELS`, `AVAILABLE_AI_MODELS`, `DEFAULT_AI_MODEL`, `getModelOption()`, `isSupportedModel()`, `normalizeModel()`. Pure functions only, no Node.js/Electron imports.
- [x] **ModelSelector Component** — `renderer/components/ai/ModelSelector.tsx` with dropdown select, disabled state while streaming, Chinese labels ("模型"), and consistent styling with existing UI.
- [x] **Shared Type Updates** — `AIConversation.model` field used for per-conversation model storage. Existing field from Phase 2-D-1 reused without migration.
- [x] **Repository Method** — `updateConversationModel(id, model)` with `normalizeModel()` fallback and `getConversation` verification. Existing `ai_conversations.model` column reused.
- [x] **IPC Handler** — `conversation:updateModel` thin handler (3 lines) delegating to repository.
- [x] **Preload API** — `aiConversations.updateModel(id, model)` exposed via contextBridge.
- [x] **UI Integration** — ModelSelector in conversation header area. `selectedModel` state tracked per conversation. Model used for all AI requests. Selector disabled while streaming. New conversations inherit current `selectedModel`. Existing token/cost display preserved.
- [x] **Model Catalog Tests** — 11 tests covering default model, `isSupportedModel`, `normalizeModel` fallbacks, `getModelOption`.
- [x] **Repository Tests** — 5 tests: create with specific model, invalid model fallback, `updateConversationModel` persistence, invalid model fallback on update, missing conversation throws.
- [x] **UI Tests** — 19 tests: `selectedModel` state, conversation model reading, fallback, streaming disable/enable, model inheritance, `updateModel` IPC call, list update, normalization, conversation switch persistence, AI request usage, no hardcoded model, token/cost display preservation.

### Phase 2-D-4: Conversation Export (v9)
- [x] **Pure Functions (shared/ai/conversationFormatter.ts)** — `formatAsMarkdown()`, `formatAsPlainText()`, `formatAsJson()`. Pure functions only, no Node.js/Electron imports.
- [x] **Service (main/services/conversationExporter.ts)** — `ConversationExporter` class with `exportConversation()`. Calls repository + formatter + writes file.
- [x] **IPC Handler** — `conversation:export` with `dialog.showSaveDialog`, correct file extension, Chinese filter names.
- [x] **Preload API** — `window.workspace.aiConversations.export(conversationId, format)`.
- [x] **Shared Types** — `ExportFormat` type, `export()` method in `AiConversationApi`.
- [x] **UI** — "导出对话" button with format dropdown (Markdown / 纯文本 / JSON) in conversation header. Success/error messages.
- [x] **Tests** — 31 tests in `conversationFormatter.test.ts` (19) + `conversationExporter.test.ts` (12).

### Phase 2-D-5: First Run Onboarding (v9)
- [x] **Onboarding Detection (main/services/firstRunDetector.ts)** — `isFirstRun(userDataPath)`, `markOnboardingComplete(userDataPath)`. Pure async functions, no IPC or renderer dependencies.
- [x] **IPC Handlers (main/ipc/onboardingHandlers.ts)** — `onboarding:check` and `onboarding:complete` channels. `setUserDataPath()` for correct per-user state file location.
- [x] **Main Process Integration (main/index.ts)** — Registers onboarding IPC handlers in `app.whenReady()`, passes `app.getPath("userData")`.
- [x] **Preload API** — `window.workspace.onboarding.check()` and `.complete()` via `ipcRenderer.invoke()`.
- [x] **Shared Types (shared/types.ts)** — `OnboardingApi` interface added to `WorkspaceApi`.
- [x] **Onboarding UI (renderer/components/onboarding/FirstRunOnboarding.tsx)** — 4-step full-page overlay: Welcome, API Key setup (with show/hide toggle), Privacy Notice (local-only storage), Free Credit (5M free tokens). Step indicator with progress bar. Next/Back navigation.
- [x] **App Integration (renderer/App.tsx)** — `FirstRunOnboarding` overlay shown when `isFirstRun === true`, checked on mount.
- [x] **Tests** — 8 tests in `tests/firstRun.test.ts`.

### Phase UI-1: Visual Redesign (v9)
- [x] **App Rename** — "Workspace Drawer" → "Woden" everywhere
- [x] **Default Menu Removal** — `Menu.setApplicationMenu(null)`
- [x] **AI Workspace Window Size** — 1200×800 default, maximized on non-Linux
- [x] **Unified Color System** — CSS variables in `styles.css`
- [x] **Sidebar Restyling** — Claude.ai-inspired white style
- [x] **Onboarding Restyling** — White card on light gray background

### Phase 3-A: Windows Packaging (v9)
- [x] **package.json Configuration** — NSIS installer, icon, productName, appId
- [x] **Build Scripts** — `build:win` script added

### Phase 3-B: Update Notification (v9)
- [x] **Update Checker Service** — GitHub release version check
- [x] **Version Comparison** — Semver with `v` prefix support
- [x] **IPC Handlers** — `update:check`, `update:openDownloadPage`
- [x] **Preload API** — `window.workspace.updates.*`
- [x] **UI Banner** — Sky-blue banner in App.tsx with dismiss
- [x] **Tests** — 13 tests

### Phase 3-C: Crash Logs (v9)
- [x] **Crash Logger Service** — `initCrashLogger()` with uncaughtException/unhandledRejection hooks
- [x] **IPC Handlers** — `crashLogs:list`, `crashLogs:clear`, `crashLogs:count`
- [x] **UI** — CrashLogViewer in Settings page with count badge
- [x] **Tests** — 30 tests

### Phase Skill-0: Skill Hub Skeleton
- [x] **Skill Hub Sidebar Navigation** — New "技能中心" nav item with Brain icon
- [x] **Skill Hub Page** (`renderer/SkillsPage.tsx`) — Left panel: skill list. Right panel: detail/launch area.
- [x] **SkillCard Component** — Shows icon, name, description, category badge, 打开 button
- [x] **SkillViewer Component** — iframe loading pm_thinking.html
- [x] **Built-in Skill: Product Thinking** — Standalone HTML tool at `renderer/assets/pm_thinking.html`
- [x] **Database** (`database/skillRepository.ts`) — `skills` + `skill_projects` tables, pre-populated
- [x] **Shared Types** — `SkillDefinition`, `SkillProject` interfaces
- [x] **IPC Handlers** — `skill:list`, `skill:get`, `skill:getEntryPath`
- [x] **Preload API** — `window.workspace.skills.*`
- [x] **Tests** — `skillRepository.test.ts` (6 tests) + `SkillsPage.test.tsx` (4 tests)

### Phase Skill-1: 技能引擎重构 + 多标签
- [x] **Part 1: 多标签系统**
  - [x] `renderer/components/skills/SkillTabBar.tsx` (≤200行) — 标签栏组件，固定"技能列表"标签不可关闭，新增/关闭/切换标签
  - [x] `renderer/components/skills/SkillTabContentViewer.tsx` (≤300行) — 标签内容渲染，SkillFormRenderer 整合
  - [x] `renderer/SkillsPage.tsx` (≤400行) — 引入标签逻辑，SkillTabBar + SkillTabContentViewer 整合
  - [x] 同一技能可多次打开（独立项目实例）
  - [x] 标签显示：技能图标 + 技能名 + 关闭按钮（×）
  - [x] 切换标签不丢失当前数据
  - [x] 关闭标签确认（未保存数据弹出确认）

- [x] **Part 2: 原生技能引擎**
  - [x] `shared/skills/types.ts` — SkillField, SkillMode, SkillConfig, SkillMeta 类型定义
  - [x] `shared/skills/builtins/pmThinking.ts` — PM思考框架转换：13个构建步骤 → 13个SkillField（textarea），7个分析维度 → 7个SkillField（textarea），promptTemplate 转为 {{变量名}} 格式
  - [x] `renderer/components/skills/SkillFormRenderer.tsx` (≤400行) — 动态表单渲染，模式切换器，「生成 Prompt」「发送到 AI 工作台」按钮，自动保存（debounce 500ms）
  - [x] 废弃 iframe 方式：`renderer/assets/pm_thinking.html` 保留但不再通过 iframe 加载

- [x] **Part 3: 项目数据持久化**
  - [x] `database/skillProjectRepository.ts` (≤300行) — `skill_projects` 表 CRUD，list/get/create/save/delete/rename
  - [x] `main/ipc/skillProjectHandlers.ts` (≤500行) — 6个 IPC channel，handler 1-5行委托给 repository
  - [x] `preload/index.ts` — `window.workspace.skillProjects.*` 暴露

- [x] **测试**
  - [x] `tests/skillProjectRepository.test.ts` — 13 tests: CRUD、filter、edge cases
  - [x] `tests/SkillsPage.test.tsx` — 4 tests: 多标签切换、加载状态

- [x] **验证**
  - [x] `npx tsc -p tsconfig.node.json --noEmit` ✅ 干净
  - [x] `npx tsc -p tsconfig.json --noEmit` ✅ 干净
  - [x] `npx vitest run` ✅ 566/566 pass

---

## 2. Current Focus

**Current version:** v9 Phase Skill-1 completed (2026-05-20)

**已完成：Phase Skill-1 — 技能引擎重构 + 多标签（566/566 tests passing）**

**Future focus:** Phase Skill-2 — .wdskill 导入导出

---

## 3. Deferred Features

These are planned but not yet started:

| Feature | Priority | Notes |
|---------|----------|-------|
| Vault password lock (local only) | P3 | Optional encryption of vault content |
| Cloud sync (optional) | P4 | Cross-device knowledge base sync |
| Automatic computer control | P4 | Requires significant runtime infrastructure |
| macOS packaging | P5 | Electron-builder config for macOS |
| Image/multimodal support | P4 | Not implemented |
| Search across conversations | P3 | Not implemented |
| Folder nesting | P4 | Not implemented |
| Sharing | P5 | Not implemented |
| Plugin system | P5 | Not implemented |
| Computer automation | P4 | Requires runtime infrastructure |
| Phase Skill-2+ | P2 | Skill import/export (.wdskill), AI generation, security layer |

---

## 4. Architecture Snapshot

### Directory Structure
```
WorkspaceDrawer/
├── main/                       # Electron main process
│   ├── index.ts               # App lifecycle, window, menus, DB init
│   ├── ipc.ts                 # IPC orchestration (~50 lines)
│   ├── deepseek.ts            # DeepSeek API (deprecated wrapper)
│   ├── aiSettings.ts          # API key management
│   ├── chatHistory.ts         # Chat storage
│   ├── exportChat.ts          # Chat export
│   ├── launchWorkspace.ts     # Workspace launch logic
│   ├── platform/              # OS adapters (Windows/macOS/Linux)
│   ├── services/              # Services (crash logger, update checker, AI, etc.)
│   └── ipc/                   # IPC handler modules
│       ├── skillHandlers.ts          # Skill IPC handlers (Phase Skill-0)
│       ├── skillProjectHandlers.ts   # Skill project IPC handlers (Phase Skill-1)
│       ├── crashLogHandlers.ts       # Crash log IPC handlers
│       ├── updateHandlers.ts         # Update check IPC handlers
│       ├── aiHandlers.ts             # AI IPC handler delegation
│       ├── vaultHandlers.ts          # Vault CRUD and search handlers
│       ├── aiWorkspaceHandlers.ts    # AI workspace window handlers
│       ├── aiConversationHandlers.ts # Conversation persistence + export
│       └── onboardingHandlers.ts     # Onboarding IPC handlers
├── preload/
│   └── index.ts               # contextBridge API
├── renderer/
│   ├── App.tsx                # App shell + sidebar + routing + onboarding overlay
│   ├── AiChatPage.tsx         # AI chat page
│   ├── SettingsPage.tsx       # Settings page
│   ├── SkillsPage.tsx         # Skill Hub page (tabbed multi-project)
│   ├── WorkspaceFormPage.tsx  # Wizard form (5-step)
│   ├── AIWorkspaceWindow.tsx  # Independent AI Workspace window
│   ├── KnowledgeVaultPage.tsx # Vault UI
│   ├── components/
│   │   ├── skills/
│   │   │   ├── SkillCard.tsx           # Skill card component
│   │   │   ├── SkillTabBar.tsx         # Multi-tab bar (Phase Skill-1)
│   │   │   ├── SkillFormRenderer.tsx   # Dynamic form renderer (Phase Skill-1)
│   │   │   └── SkillTabContentViewer.tsx # Tab content viewer (Phase Skill-1)
│   │   ├── ai/ModelSelector.tsx        # Model dropdown selector
│   │   ├── onboarding/FirstRunOnboarding.tsx  # Onboarding overlay
│   │   └── ui/                         # UI primitives
│   ├── assets/
│   │   └── pm_thinking.html            # Product Thinking HTML (retained, no longer iframe-loaded)
│   └── styles.css             # Tailwind + CSS variables
├── database/
│   ├── skillRepository.ts         # Skill DB CRUD (Phase Skill-0)
│   ├── skillProjectRepository.ts  # Skill project DB CRUD (Phase Skill-1)
│   ├── workspaceRepository.ts     # Workspace DB CRUD
│   ├── vaultRepository.ts         # Vault DB CRUD
│   └── aiConversationRepository.ts # AI conversation persistence
├── shared/
│   ├── types.ts               # Shared types
│   ├── validation.ts          # Workspace validation
│   ├── skills/
│   │   ├── types.ts           # SkillDefinition, SkillConfig, SkillField, SkillMode, SkillProject (Phase Skill-1)
│   │   └── builtins/
│   │       └── pmThinking.ts  # PM Thinking built-in skill config (Phase Skill-1)
│   └── ai/                    # AI shared types (framework-agnostic)
├── tests/
│   ├── skillRepository.test.ts        # 6 tests (Phase Skill-0)
│   ├── skillProjectRepository.test.ts # 13 tests (Phase Skill-1)
│   ├── SkillsPage.test.tsx            # 4 tests (Phase Skill-0 + tabs)
│   └── ... (other test files)
└── docs/ (PRODUCT.md, ARCHITECTURE.md, PROJECT_STATUS.md, NEXT_STEPS.md)
```

### Dependency Flow
```
renderer/ ──IPC──> preload/ ──contextBridge──> main/ ──> database/
                    main/ ──> main/services/ ──> main/platform/
                    main/ ──> shared/ (types + pure functions)
                    renderer/ ──> shared/ (types only)
```

### File Size Compliance

| File | Lines | Limit | Status |
|------|-------|-------|--------|
| `renderer/SkillsPage.tsx` | ~95 | 400 | ✅ |
| `renderer/components/skills/SkillTabBar.tsx` | ~100 | 200 | ✅ |
| `renderer/components/skills/SkillFormRenderer.tsx` | ~190 | 400 | ✅ |
| `renderer/components/skills/SkillTabContentViewer.tsx` | ~85 | 300 | ✅ |
| `database/skillProjectRepository.ts` | ~180 | 300 | ✅ |
| `main/ipc/skillProjectHandlers.ts` | ~70 | 500 | ✅ |
| `shared/skills/types.ts` | ~100 | 300 | ✅ |
| `shared/skills/builtins/pmThinking.ts` | ~220 | 500 | ✅ |

---

## 5. Test Coverage

### Test Files (35 total, 566 tests passing)

| File | Tests | Area |
|------|-------|------|
| `skillProjectRepository.test.ts` | 13 | Skill project repository (Phase Skill-1) |
| `SkillsPage.test.tsx` | 4 | Skill Hub page + tabs (Phase Skill-0 & -1) |
| `skillRepository.test.ts` | 6 | Skill repository (Phase Skill-0) |
| ... | 543 | Other files |

---

## 6. Validation Results

| Command | Status |
|---------|--------|
| `npx tsc -p tsconfig.node.json --noEmit` | ✅ Clean (0 errors) |
| `npx tsc -p tsconfig.json --noEmit` | ✅ Clean (0 errors) |
| `npx vitest run` | ✅ 566 pass (35 files) |

---

## 7. Recent Completion: Phase Skill-1 — 技能引擎重构 + 多标签

### Part 1: 多标签系统

**SkillTabBar.tsx** (≤200行)
- 固定「技能列表」标签（不可关闭）
- 动态标签列表（技能图标 + 技能名 + × 关闭按钮）
- 「+」按钮创建空白项目
- 标签切换：activeProjectId 驱动
- inactive 标签显示为灰色，active 标签白色高亮

**SkillTabContentViewer.tsx** (≤300行)
- 接收 skill / modeId / formData 作为 props
- 整合 SkillFormRenderer 进行表单渲染
- 纯净的状态提升模式，数据由 SkillsPage 管理

**SkillsPage.tsx**
- 标签栏 + 内容区双栏结构
- 数据加载：skills + projects 并行加载
- 项目 CRUD 全部通过 IPC 委托到数据库
- 同一技能可多次打开（不同 projectId）
- 无 activeProject 时显示技能列表视图

### Part 2: 原生技能引擎

**shared/skills/types.ts** — Skill-1 新增类型：
- `SkillField` — 字段定义（id, label, type, placeholder, required, promptVar）
- `SkillMode` — 模式定义（id, label, fields[], promptTemplate）
- `SkillConfig` — 完整技能配置（id, name, description, category, icon, modes[]）
- `SkillMeta` — 预留 Store 字段（author, authorId, storeId, signature, publishedAt, downloads, price）
- `SkillTab` — UI 标签状态类型
- `SkillProjectRecord` — 数据库记录类型（id, skillId, tabLabel, modeId, formData, createdAt, updatedAt）
- `FormField`, `FormStep`, `SkillFormData` — 表单 UI 类型

**shared/skills/builtins/pmThinking.ts** (≤220行)
- Build 模式（创造模式）：13 个框架步骤 → 13×6 个 SkillField（全部 textarea）
- Analyze 模式（分析模式）：7 个分析维度 → 7×4 个 SkillField（全部 textarea）
- Prompt 模板：`{{b_product}}`, `{{f1_pain}}` 等占位符格式
- FormSteps：每个模式对应一套表单步骤
- 所有 label/placeholder 为中文，从 pm_thinking.html 原文提取

**SkillFormRenderer.tsx** (≤400行)
- 动态表单渲染：SkillConfig → 表单
- 模式切换器（构建模式/分析模式）
- 「生成 Prompt」按钮 → 填充 promptTemplate → 复制到剪贴板
- 「发送到 AI 工作台」按钮 → 跳转 /ai 路由并填入 Prompt
- 自动保存：字段变更后 debounce 500ms 保存到 SQLite

### Part 3: 项目数据持久化

**database/skillProjectRepository.ts** (≤180行)
- 表 `skill_projects`：id, skillId, tabLabel, modeId, formData, createdAt, updatedAt
- 方法：listProjects, getProject, createProject, updateProject, updateProjectFormData, renameProject, deleteProject
- 支持按 skillId 过滤

**main/ipc/skillProjectHandlers.ts** (≤70行)
- Channels: `skillProject:list`, `skillProject:get`, `skillProject:create`, `skillProject:save`, `skillProject:delete`, `skillProject:rename`
- 每个 handler 1-5 行，委托给 repository

**preload/index.ts** — `window.workspace.skillProjects.*` 暴露

### 废弃 iframe 方式
- `SkillViewer.tsx` 已删除（不再存在）
- `renderer/assets/pm_thinking.html` 保留文件但不再通过 iframe 加载
- 原有 skillRepository 中 `getEntryPath` 标记为 `@deprecated`

---

## 8. Strict Scope — Not Implemented (Deferred)

下列功能在 v9 Phase Skill-1 中明确不实现，留待后续版本：
- `.wdskill` 导入导出（Skill-2）
- AI 生成技能（Skill-3）
- 技能搜索/筛选
- 云同步/Store 联网功能
- 任意代码执行
- `SkillMeta` 字段的任何实际逻辑
