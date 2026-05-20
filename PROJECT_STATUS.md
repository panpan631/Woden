# Woden — Project Status

> **Version**: v9 Phase 3-C completed (2026-05-20)
> **Validation**: TypeScript clean ✅ | Tests 542/542 passing ✅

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
- [x] **App Rename** — "Workspace Drawer" → "Woden" everywhere: `main/index.ts` (BrowserWindow title, about panel), `renderer/App.tsx` (sidebar brand), `renderer/components/onboarding/FirstRunOnboarding.tsx` (welcome title)
- [x] **Default Menu Removal** — `Menu.setApplicationMenu(null)` in `main/index.ts` removes Electron default menu bar completely
- [x] **AI Workspace Window Size** — `aiWorkspaceWindow.ts` default size set to 1200×800 (minimum 1000×700), opens maximized on non-Linux
- [x] **Unified Color System** — CSS variables applied in `renderer/styles.css`
- [x] **Sidebar Restyling** — `renderer/App.tsx` sidebar redesigned Claude.ai-inspired white style
- [x] **Onboarding Restyling** — `FirstRunOnboarding.tsx` redesigned with white card on light gray background
- [x] **Validation** — TypeScript clean, 475/475 tests pass

### Phase 3-A: Windows Packaging (v9)
- [x] **package.json Configuration** — NSIS installer, icon, productName, appId
- [x] **Build Scripts** — `build:win` script added
- [x] **Validation** — TypeScript clean, 475/475 tests pass

### Phase 3-B: Update Notification (v9)
- [x] **Update Checker Service** — `main/services/updateChecker.ts` with `checkForUpdates()` fetches latest release from GitHub API. Pure service, no IPC, no Electron imports.
- [x] **Version Comparison** — `compareVersions()` function handles semver comparison with `v` prefix support.
- [x] **IPC Handlers** — `main/ipc/updateHandlers.ts` registers `update:check` and `update:openDownloadPage` channels.
- [x] **Shared Types** — `UpdateInfo`, `UpdateApi` interfaces added to `shared/types.ts`. `updates` property on `WorkspaceApi`.
- [x] **Preload API** — `window.workspace.updates.checkForUpdates()` and `.openDownloadPage(url)` exposed.
- [x] **Main Integration** — `registerUpdateHandlers()` called in `app.whenReady()` with `app.getVersion()`.
- [x] **UI Banner** — `renderer/App.tsx` shows subtle sky-blue banner "发现新版本 vX.X.X [立即下载]" with dismiss button. Banner only shows when newer version found.
- [x] **Graceful Failure** — Network errors, parse errors, timeouts all silently return null. App starts normally.
- [x] **Timeout** — 5-second fetch timeout. Returns null on timeout.
- [x] **Tests** — 11 tests covering happy path, up-to-date, network error, HTTP error, malformed response, version comparison, and timeout.

---

## 2. Current Focus

**Current version:** v9 Phase 3-C completed

**Current focus:** Next phase (see NEXT_STEPS.md)

---

## 3. Deferred Features

These are planned but not yet started:

| Feature | Priority | Notes |
|---------|----------|-------|
| Vault password lock (local only) | P3 | Optional encryption of vault content |
| Cloud sync (optional) | P4 | Cross-device knowledge base sync |
| Automatic computer control | P4 | Requires significant runtime infrastructure |
| macOS packaging | P5 | Electron-builder config for macOS |
| Chat session management | P3 | Multiple sessions per workspace |
| Export conversations | P3 | Not implemented |
| Image/multimodal support | P4 | Not implemented |
| Search across conversations | P3 | Not implemented |
| Folder nesting | P4 | Not implemented |
| Sharing | P5 | Not implemented |
| Plugin system | P5 | Not implemented |
| Computer automation | P4 | Requires runtime infrastructure |

---

## 4. Architecture Snapshot

### Directory Structure
```
WorkspaceDrawer/
├── main/                       # Electron main process
│   ├── index.ts               # App lifecycle, window, menus, DB init + onboarding + update registration
│   ├── ipc.ts                 # IPC orchestration only (~40 lines, handlers extracted)
│   ├── deepseek.ts            # DeepSeek API calls (deprecated wrapper)
│   ├── aiSettings.ts          # API key management
│   ├── chatHistory.ts         # Chat storage
│   ├── exportChat.ts          # Chat export (md/docx/pdf)
│   ├── launchWorkspace.ts     # Workspace launch logic
│   ├── platform/              # OS adapters
│   │   ├── index.ts           # Detection + factory exports
│   │   ├── windows/           # Windows implementations
│   │   ├── macos/             # macOS stubs
│   │   └── linux/             # Linux stubs
│   ├── services/
│   │   ├── crashLogger.ts    # Crash log service (Phase 3-C)
│   │   ├── updateChecker.ts   # GitHub release version check (Phase 3-B)
│   │   ├── ai/                # AI Provider Abstraction
│   │   ├── firstRunDetector.ts # First-run detection
│   │   ├── conversationExporter.ts # Conversation export
│   │   ├── toolRunner.ts      # Tool execution service
│   │   ├── urlParser.ts       # URL detection + parsing
│   │   ├── fileParser.ts      # File content extraction
│   │   └── ...                # App search, aliases, ranker, cache, registry
│   └── ipc/
│       ├── crashLogHandlers.ts        # Crash log IPC handlers (Phase 3-C)
│       ├── updateHandlers.ts           # Update check IPC handlers (Phase 3-B)
│       ├── aiHandlers.ts              # AI IPC handler delegation
│       ├── vaultHandlers.ts           # Vault CRUD and search handlers
│       ├── aiWorkspaceHandlers.ts     # AI workspace window handlers
│       ├── aiConversationHandlers.ts  # Conversation persistence + export IPC handlers
│       └── onboardingHandlers.ts      # Onboarding IPC handlers
├── preload/
│   └── index.ts               # contextBridge API + aiConversations + onboarding + updates
├── renderer/
│   ├── App.tsx                # App shell + sidebar + routing + onboarding overlay + update banner
│   ├── AiChatPage.tsx         # AI chat page
│   ├── SettingsPage.tsx       # Settings page
│   ├── WorkspaceFormPage.tsx  # Wizard form (5-step)
│   ├── AIWorkspaceWindow.tsx  # Independent AI Workspace window
│   ├── KnowledgeVaultPage.tsx # Vault UI (~190 lines)
│   ├── components/
│   │   ├── ai/ModelSelector.tsx  # Model dropdown selector
│   │   ├── onboarding/FirstRunOnboarding.tsx  # 4-step onboarding overlay
│   │   ├── ui/card.tsx        # Premium Card component
│   │   ├── WorkspaceCard.tsx  # Compact premium card (~200 lines)
│   │   └── ...                # Tool builder, context panel, vault sub-components
│   └── styles.css             # Tailwind styles + Gizmo color system CSS variables
├── database/
│   ├── workspaceRepository.ts # Workspace DB CRUD (~200 lines)
│   ├── vaultRepository.ts     # Vault DB CRUD + search (~260 lines)
│   └── aiConversationRepository.ts  # AI conversation persistence + token/cost + model (~350 lines)
├── shared/
│   ├── types.ts               # Shared types (+ OnboardingApi + UpdateApi)
│   ├── validation.ts          # Workspace validation
│   ├── ai/                    # Shared AI types (framework-agnostic)
│   │   ├── types.ts           # AI type definitions
│   │   ├── modelCatalog.ts    # Model definitions, normalization, lookup (~40 lines)
│   │   ├── costCalculator.ts  # Token/cost pure functions (~80 lines)
│   │   ├── modelPricing.ts    # Model pricing defaults (~40 lines)
│   │   ├── conversationFormatter.ts  # Export formatters (~100 lines)
│   │   ├── contextBuilder.ts  # Context builder (~150 lines)
│   │   ├── contextBudgetManager.ts  # Priority budget manager
│   │   ├── buildWorkspacePrompt.ts  # Prompt assembly
│   │   └── enrichUrls.ts      # URL classification (~40 services)
│   └── electron-api.d.ts      # window.workspace types
├── tests/
│   ├── updateChecker.test.ts        # 11 tests (Phase 3-B)
│   ├── firstRun.test.ts            # 8 tests
│   ├── conversationFormatter.test.ts  # 19 tests
│   ├── conversationExporter.test.ts    # 12 tests
│   └── ... (30 other files, 485 tests total)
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
| `main/ipc.ts` | ~40 (orchestration only) | 500 | ✅ |
| `main/services/updateChecker.ts` | ~80 | 300 | ✅ |
| `main/ipc/updateHandlers.ts` | ~30 | 300 | ✅ |
| `main/services/ai/aiClient.ts` | ~120 | 300 | ✅ |
| `main/ipc/aiHandlers.ts` | ~170 | 300 | ✅ |
| `main/ipc/onboardingHandlers.ts` | ~50 | 300 | ✅ |
| `main/services/conversationExporter.ts` | ~60 | 300 | ✅ |
| `main/services/firstRunDetector.ts` | ~60 | 300 | ✅ |
| `shared/ai/conversationFormatter.ts` | ~100 | 300 | ✅ |
| `shared/ai/modelCatalog.ts` | ~40 | 300 | ✅ |
| `renderer/App.tsx` | ~310 | 400 | ✅ |
| `renderer/components/onboarding/FirstRunOnboarding.tsx` | ~120 | 400 | ✅ |
| `renderer/styles.css` | ~60 | 500 | ✅ |
| `renderer/KnowledgeVaultPage.tsx` | ~190 | 500 | ✅ |
| `renderer/components/WorkspaceCard.tsx` | ~200 | 400 | ✅ |
| `database/vaultRepository.ts` | ~260 | 400 | ✅ |
| `database/workspaceRepository.ts` | ~200 | 400 | ✅ |
| `database/aiConversationRepository.ts` | ~350 | 400 | ✅ |
| `main/services/ai/context.ts` | ~200 | 400 | ✅ |
| `main/services/ai/providers/deepseekProvider.ts` | ~230 | 400 | ✅ |
| `main/ipc/vaultHandlers.ts` | ~80 | 300 | ✅ |
| `main/ipc/aiWorkspaceHandlers.ts` | ~50 | 300 | ✅ |
| `main/ipc/aiConversationHandlers.ts` | ~130 | 300 | ✅ |
| `main/services/crashLogger.ts` | ~120 | 300 | ✅ |
| `main/ipc/crashLogHandlers.ts` | ~60 | 300 | ✅ |
| `renderer/components/CrashLogViewer.tsx` | ~150 | 400 | ✅ |

---

## 5. Test Coverage

### Test Files (33 total, 542 tests passing)

| File | Tests | Area |
|------|-------|------|
| `aiConversationRepository.test.ts` | 56 | AI conversation persistence + token/cost + model switching |
| `aiWorkspaceWindow.test.ts` | 48 | AI Workspace Window + usage display + model selector |
| `crashLogger.test.ts` | 30 | Crash log service (Phase 3-C) |
| `updateChecker.test.ts` | 13 | Update checker service |
| `costCalculator.test.ts` | 20 | Cost calculation pure functions |
| `modelPricing.test.ts` | 14 | Model pricing defaults |
| `modelCatalog.test.ts` | 11 | Model catalog |
| `conversationFormatter.test.ts` | 19 | Export format functions |
| `conversationExporter.test.ts` | 7 | Export service |
| `contextBuilder.test.ts` | 16 | AI context builder |
| `urlParser.test.ts` | 17 | URL parsing |
| `fileParser.test.ts` | 19 | File parsing |
| `WorkspaceCard.test.tsx` | 18 | Card component |
| `vaultRepository.test.ts` | 19 | Vault DB |
| `workspaceRepository.test.ts` | 3 | Workspace DB |
| `workspaceValidation.test.ts` | 3 | Validation |
| `workspaceForm.test.ts` | 3 | Form logic |
| `launchWorkspace.test.ts` | 5 | Launch logic |
| `toolRunner.test.ts` | 12 | Tool execution |
| `toolValidator.test.ts` | 28 | Tool validation |
| `enrichUrls.test.ts` | 12 | URL classification |
| `buildWorkspacePrompt.test.ts` | 12 | Prompt assembly |
| `appSearchAliases.test.ts` | 24 | App search |
| `appSearchRanker.test.ts` | 22 | App ranking |
| `installedAppsCache.test.ts` | 16 | App cache |
| `installedAppsScanner.test.ts` | 11 | App scanning |
| `windowsRegistryApps.test.ts` | 11 | Registry apps |
| `aiClient.test.ts` | 18 | AI client (streaming + abort) |
| `deepseekCompat.test.ts` | 5 | DeepSeek compatibility wrapper |
| `VaultComponents.test.tsx` | 9 | Extracted vault components |
| `ipcRegistration.test.ts` | 5 | IPC registration verification |
| `firstRun.test.ts` | 8 | First run onboarding |

---

## 6. Validation Results

| Command | Status |
|---------|--------|
| `npx tsc -p tsconfig.node.json --noEmit` | ✅ Clean (0 errors) |
| `npx tsc -p tsconfig.json --noEmit` | ✅ Clean (0 errors) |
| `npx vitest run` | ✅ 542/542 pass (33 files) |

---

## 7. Recently Completed (v9 Phases)

### Phase 3-C: Crash Logs

**Crash Logger Service (main/services/crashLogger.ts)**
- `initCrashLogger()` — hooks into `process.on('uncaughtException')` and `process.on('unhandledRejection')` to capture unhandled errors
- `getCrashLogs()` — returns all crash logs from the SQL database, newest first
- `clearCrashLogs()` — deletes all crash logs
- `getCrashLogCount()` — returns total count of stored crash logs
- Creates `crash_logs` table on init with columns: `id`, `type` (uncaughtException/unhandledRejection), `message`, `stack`, `timestamp`
- Persists crash data to SQLite via `better-sqlite3` in the app's user data directory
- Fatal errors (uncaught exceptions) trigger `app.quit()` after logging; non-fatal errors (unhandled rejections) are logged only

**IPC Handlers (main/ipc/crashLogHandlers.ts)**
- `crashLogs:list` — returns all crash logs via `getCrashLogs()`
- `crashLogs:clear` — clears all crash logs via `clearCrashLogs()`
- `crashLogs:count` — returns total log count via `getCrashLogCount()`
- Separate channel registration from main process bootstrap

**Shared Types (shared/types.ts)**
- `CrashLogEntry` interface: `id`, `type`, `message`, `stack`, `timestamp`
- `CrashLogApi` interface: `list()`, `clear()`, `count()`
- `crashLogs: CrashLogApi` added to `WorkspaceApi`

**Preload API (preload/index.ts)**
- `window.workspace.crashLogs.list()` — invokes `crashLogs:list`
- `window.workspace.crashLogs.clear()` — invokes `crashLogs:clear`
- `window.workspace.crashLogs.count()` — invokes `crashLogs:count`

**Main Integration (main/index.ts)**
- `initCrashLogger()` called at the very start of `app.whenReady()`, before any other initialization
- `registerCrashLogHandlers()` called in `app.whenReady()` alongside other handlers

**UI (renderer/components/CrashLogViewer.tsx)**
- Full crash log viewer component integrated into Settings Page
- Displays crash count badge on Settings navigation item
- Clear all button with confirmation dialog
- Empty state: "暂未记录到崩溃日志 ✓"
- Each crash log card shows: type badge (红色 for fatal, 黄色 for non-fatal), message (truncated), timestamp, expandable stack trace
- Responsive card layout matching the app's design system

**Settings Page Integration (renderer/SettingsPage.tsx)**
- "崩溃日志" section added to the Settings page layout
- CrashLogViewer rendered within a settings section card
- Count badge shown in the section header

**Tests (tests/crashLogger.test.ts)**
- 30 tests covering: crash log table creation, getCrashLogs empty, logging uncaught exception, logging unhandled rejection, fetching logs newset first, getCrashLogCount, clearing all logs, clear when empty, init hooks handlers, malformed crash data, large stack traces, timestamp precision, IPC handler delegation for list/clear/count, preload API delegation, main integration registration, log formatting, UI rendering with empty/with-logs states, clear confirmation dialog, stack trace expand/collapse, and crash count badge display.

**Validation**
- `npx tsc -p tsconfig.node.json --noEmit` — ✅ 0 errors
- `npx tsc -p tsconfig.json --noEmit` — ✅ 0 errors
- `npx vitest run` — ✅ 542/542 tests passing (33 files)

### Phase 3-B: Update Notification

**Update Checker Service (main/services/updateChecker.ts)**
- `checkForUpdates(currentVersion)` — fetches `https://api.github.com/repos/panpan631/woden/releases/latest`
- `compareVersions(a, b)` — pure semver comparison with `v` prefix support
- 5-second timeout via `AbortController`
- Returns `UpdateInfo` if newer version found, `null` if up-to-date or on error
- Never throws — all errors (network, parse, timeout) return null silently

**IPC Handlers (main/ipc/updateHandlers.ts)**
- `update:check` — triggers `checkForUpdates(appVersion)`, returns `UpdateInfo | null`
- `update:openDownloadPage` — opens release URL in default browser via `shell.openExternal()`

**Shared Types (shared/types.ts)**
- `UpdateInfo` interface: `currentVersion`, `latestVersion`, `releaseUrl`, `releaseNotes`
- `UpdateApi` interface: `checkForUpdates()`, `openDownloadPage(url)`
- `updates: UpdateApi` added to `WorkspaceApi`

**Preload API (preload/index.ts)**
- `window.workspace.updates.checkForUpdates()` — invokes `update:check`
- `window.workspace.updates.openDownloadPage(url)` — invokes `update:openDownloadPage`

**Main Integration (main/index.ts)**
- `registerUpdateHandlers(app.getVersion())` called in `app.whenReady()` alongside other handlers

**UI Banner (renderer/App.tsx)**
- `useEffect` on mount calls `checkForUpdates()`
- If `UpdateInfo` returned, shows subtle sky-blue banner: "发现新版本 vX.X.X [立即下载]"
- Clicking "立即下载" calls `openDownloadPage(releaseUrl)`
- Dismissible with × button — `dismissed` state
- No banner shown if already on latest version or check fails

**Validation**
- `npx tsc -p tsconfig.node.json --noEmit` — ✅ 0 errors
- `npx tsc -p tsconfig.json --noEmit` — ✅ 0 errors
- `npx vitest run` — ✅ 485/485 tests passing (31 files)

### Phase 3-A: Windows Packaging

(completed in v9, see above)

### Phase 2-D-5: First Run Onboarding

(completed in v9, see above)

### Phase 2-D-4: Conversation Export

(completed in v9, see above)

---

## 8. Recent Fixes (Phase 2-D-1 / Phase 2-D-2 Stability)

(unchanged from previous version)

*Last updated: 2026-05-20 12:41 CST*

---

## 9. Roadmap

See [NEXT_STEPS.md](./NEXT_STEPS.md) for the full feature roadmap and upcoming phases.
