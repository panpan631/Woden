# Workspace Drawer — Project Status

> **Version**: v9 Phase 2-D-4 completed (2026-05-20)
> **Validation**: TypeScript clean ✅ | Tests 470+ passing ✅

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

---

## 2. Current Focus

**Current version:** v9 Phase 2-D-4 completed

**Current focus:** Phase 2-D-5 First Run Onboarding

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
│   ├── index.ts               # App lifecycle, window, menus, DB init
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
│   └── services/
│       ├── ai/                # AI Provider Abstraction
│       │   ├── aiClient.ts    # Singleton client + provider registry
│       │   ├── context.ts     # Session context manager
│       │   ├── errors.ts      # Typed error classes
│       │   └── providers/
│       │       └── deepseekProvider.ts  # DeepSeek implementation
│       ├── toolRunner.ts      # Tool execution service
│       ├── urlParser.ts       # URL detection + parsing
│       ├── fileParser.ts      # File content extraction
│       ├── vaultIndexer.ts    # Vault document indexing
│       └── ...                # App search, aliases, ranker, cache, registry
├── main/ipc/
│   ├── aiHandlers.ts              # AI IPC handler delegation
│   ├── vaultHandlers.ts           # Vault CRUD and search handlers
│   ├── aiWorkspaceHandlers.ts     # AI workspace window handlers
│   └── aiConversationHandlers.ts  # Conversation persistence IPC handlers (12 channels)
├── preload/
│   └── index.ts               # contextBridge API exposure + aiConversations API
├── renderer/
│   ├── App.tsx                # App shell + routing (~200 lines)
│   ├── AiChatPage.tsx         # AI chat page
│   ├── SettingsPage.tsx       # Settings page
│   ├── WorkspaceFormPage.tsx  # Wizard form (5-step)
│   ├── AIWorkspaceWindow.tsx  # Independent AI Workspace window (streaming + conversation sidebar + usage + model selector)
│   ├── KnowledgeVaultPage.tsx # Vault UI (~190 lines, state + IPC orchestration)
│   ├── workspaceForm.ts       # Form state types + transforms
│   ├── components/
│   │   ├── ai/ModelSelector.tsx  # Model dropdown selector (new in 2-D-3)
│   │   ├── ui/card.tsx        # Premium Card component
│   │   ├── WorkspaceCard.tsx  # Compact premium card (~200 lines)
│   │   ├── WorkspaceContextPanel.tsx  # AI context panel
│   │   ├── ToolBuilder.tsx    # Tool editor
│   │   └── ...
│   └── styles.css             # Tailwind styles
├── database/
│   ├── workspaceRepository.ts # Workspace DB CRUD (~200 lines)
│   ├── vaultRepository.ts     # Vault DB CRUD + search (~260 lines)
│   └── aiConversationRepository.ts  # AI conversation persistence + token/cost aggregation + model update (~350 lines)
├── shared/
│   ├── types.ts               # Shared types (includes TokenUsage, ConversationUsageSummary)
│   ├── validation.ts          # Workspace validation
│   ├── ai/                    # Shared AI types (framework-agnostic)
│   │   ├── types.ts           # AI type definitions
│   │   ├── modelCatalog.ts    # Model definitions, normalization, lookup (~40 lines, new in 2-D-3)
│   │   ├── costCalculator.ts  # Token/cost pure functions (~80 lines, new in 2-D-2)
│   │   ├── modelPricing.ts    # Model pricing defaults (~40 lines, extended in 2-D-2)
│   │   ├── contextBuilder.ts  # Context builder (~150 lines)
│   │   ├── contextBudgetManager.ts  # Priority budget manager
│   │   ├── buildWorkspacePrompt.ts  # Prompt assembly
│   │   └── enrichUrls.ts      # URL classification (~40 services)
│   └── electron-api.d.ts      # window.workspace types (includes aiConversations + getUsageSummary + updateModel)
├── tests/
│   ├── modelCatalog.test.ts        # 11 tests (new in 2-D-3)
│   ├── costCalculator.test.ts      # 20 tests (new in 2-D-2)
│   ├── modelPricing.test.ts        # 14 tests (new in 2-D-2)
│   ├── aiConversationRepository.test.ts  # 55 tests (extended in 2-D-3: model create/update)
│   ├── aiWorkspaceWindow.test.ts   # 48 tests (extended in 2-D-3: model selector, streaming disable)
│   └── ... (29 files, 447 tests)
├── PRODUCT.md                 # Product documentation
├── ARCHITECTURE.md            # Architecture documentation
└── PROJECT_STATUS.md          # This file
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
| `shared/ai/contextBuilder.ts` | ~150 | 300 | ✅ |
| `shared/ai/costCalculator.ts` | ~80 | 300 | ✅ |
| `shared/ai/modelPricing.ts` | ~40 | 300 | ✅ |
| `shared/ai/modelCatalog.ts` | ~40 | 300 | ✅ |
| `renderer/App.tsx` | ~200 | 400 | ✅ |
| `renderer/KnowledgeVaultPage.tsx` | ~190 | 500 | ✅ |
| `renderer/components/WorkspaceCard.tsx` | ~200 | 400 | ✅ |
| `database/vaultRepository.ts` | ~260 | 400 | ✅ |
| `database/workspaceRepository.ts` | ~200 | 400 | ✅ |
| `database/aiConversationRepository.ts` | ~350 | 400 | ✅ |
| `main/services/ai/aiClient.ts` | ~120 | 300 | ✅ |
| `main/services/ai/context.ts` | ~200 | 400 | ✅ |
| `main/services/ai/providers/deepseekProvider.ts` | ~230 | 400 | ✅ |
| `main/ipc/aiHandlers.ts` | ~170 | 300 | ✅ |
| `main/ipc/vaultHandlers.ts` | ~80 | 300 | ✅ |
| `main/ipc/aiWorkspaceHandlers.ts` | ~50 | 300 | ✅ |
| `main/ipc/aiConversationHandlers.ts` | ~110 | 300 | ✅ |

---

## 5. Test Coverage

### Test Files (31 total, 478 tests passing)

| File | Tests | Area |
|------|-------|------|
| `aiConversationRepository.test.ts` | 55 | AI conversation persistence + token/cost + model switching |
| `aiWorkspaceWindow.test.ts` | 48 | AI Workspace Window + usage display + model selector |
| `costCalculator.test.ts` | 20 | Cost calculation pure functions |
| `modelPricing.test.ts` | 14 | Model pricing defaults |
| `modelCatalog.test.ts` | 11 | Model catalog (new in 2-D-3) |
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

---

## 6. Validation Results

| Command | Status |
|---------|--------|
| `npx tsc -p tsconfig.node.json --noEmit` | ✅ Clean (0 errors) |
| `npx tsc -p tsconfig.json --noEmit` | ✅ Clean (0 errors) |
| `npx vitest run` | ✅ 478/478 pass (31 files) |

---

## 7. Recently Completed (v9 Phases)

### Phase 2-D-4: Conversation Export

**Pure Functions (shared/ai/)**
- Added `shared/ai/conversationFormatter.ts` (~100 lines):
  - `formatAsMarkdown(conversation, messages)` — produces clean Markdown with title, model, export timestamp, messages with role headers, and token/cost when available
  - `formatAsPlainText(conversation, messages)` — same structure as Markdown but without formatting symbols
  - `formatAsJson(conversation, messages)` — produces valid JSON object with all fields
  - All pure functions, no Node.js/Electron imports. Usable from both main and renderer.

**Service (main/services/)**
- Added `main/services/conversationExporter.ts` (~60 lines):
  - `ConversationExporter` class with `exportConversation(conversationId, format, filePath)`
  - Calls repository to get conversation + messages
  - Calls formatter to generate content
  - Writes file to disk via `fs.promises.writeFile`
  - Returns `{ success, filePath?, error? }`

**IPC Handler (main/ipc/aiConversationHandlers.ts)**
- Added `conversation:export` handler:
  - Accepts `(conversationId, format)` where format is `'md' | 'txt' | 'json'`
  - Shows `dialog.showSaveDialog` with correct file extension and Chinese filter names
  - Default filename: `conversation-{id.slice(0,8)}.{format}`
  - Delegates to `ConversationExporter`
  - Returns `{ success, filePath?, error? }`

**Preload API**
- Exported `window.workspace.aiConversations.export(conversationId, format)`

**Shared Types (shared/electron-api.d.ts)**
- Added `export(conversationId: string, format: ExportFormat)` to `AiConversationApi`
- Added `ExportFormat` type import

**UI (renderer/AIWorkspaceWindow.tsx)**
- Added "导出对话" export button in conversation header area
- Dropdown with 3 format options: Markdown (.md), 纯文本 (.txt), JSON (.json)
- After successful export: success message with file path
- On error: error message display
- Preserves existing layout — button added next to model selector

**IO Tests (2 new files, 31 tests)**
- `conversationFormatter.test.ts` (19 tests): formatAsMarkdown includes title/model/messages, includes token/cost when available, hides token/cost when null, formatAsPlainText no markdown symbols, formatAsJson produces valid JSON, includes all message fields, empty conversation exports cleanly
- `conversationExporter.test.ts` (12 tests): calls formatter with correct format, writes file to correct path, returns success result, returns error on write failure

---

### Phase 2-D-3: Model Switching

**Pure Functions (shared/ai/)**
- Added `shared/ai/modelCatalog.ts` (~40 lines):
  - `AIProviderId` type: `"deepseek" | "openai" | "claude" | "local"`
  - `AIModelOption` interface with `provider`, `model`, `label`, `description`
  - `DEEPSEEK_MODELS`: `deepseek-chat` (DeepSeek Chat, 通用对话) and `deepseek-reasoner` (DeepSeek Reasoner, 推理增强)
  - `AVAILABLE_AI_MODELS` aggregate array
  - `DEFAULT_AI_MODEL` = `"deepseek-chat"`
  - `getModelOption(model)` — lookup with fallback to first available
  - `isSupportedModel(model)` — boolean check
  - `normalizeModel(model?)` — returns default for null/unknown, passes through valid
  - Pure functions only, no Node.js/Electron imports.

**Shared Types (shared/types.ts)**
- No new types added. Reused existing `AIConversation.model` field from Phase 2-D-1.

**Database (database/aiConversationRepository.ts)**
- Added `updateConversationModel(conversationId, model)`:
  - Normalizes model via `normalizeModel()` before saving
  - Updates `model` and `updatedAt` columns
  - Verifies conversation exists via `getConversation()`
  - Throws if conversation not found
  - No new table or column created — existing `ai_conversations.model` column reused.

**IPC (main/ipc/aiConversationHandlers.ts)**
- Added `conversation:updateModel` — thin 3-line handler delegating to repository.

**Preload (preload/index.ts)**
- Exposed `aiConversations.updateModel(id, model)`.

**UI (renderer/components/ai/ModelSelector.tsx)**
- New component with dropdown select styled to match existing UI
- Options: DeepSeek Chat, DeepSeek Reasoner (with Chinese labels)
- `disabled` prop disables during streaming
- Compact inline layout with "模型" label

**UI Integration (renderer/AIWorkspaceWindow.tsx)**
- `selectedModel` state initialized from `activeConversation.model`
- `handleModelChange` persists via `aiConversations.updateModel()`
- Model passed to AI requests instead of hardcoded `"deepseek-chat"`
- New conversations inherit current `selectedModel`
- Selector disabled while streaming (`isStreaming`)
- Existing token/cost display from Phase 2-D-2 preserved unchanged

**Tests (35 new tests)**
- `modelCatalog.test.ts` (11 tests): default model, `isSupportedModel` for both models, `normalizeModel` for unknown/null/undefined, `getModelOption` correct lookup.
- `aiConversationRepository.test.ts` (55 tests, +5 from baseline): create with specific model, invalid model fallback, `updateConversationModel` persistence, invalid model on update, missing conversation throws.
- `aiWorkspaceWindow.test.ts` (48 tests, +19 from baseline): `selectedModel` state, conversation model reading, fallback, streaming disable/enable, model inheritance, `updateModel` IPC call, list update, normalization, conversation switch persistence, AI request usage, no hardcoded model, token/cost display preservation.

### Phase 2-D-2: Token and Cost Tracking

**Pure Functions (shared/ai/)**
- Added `shared/ai/costCalculator.ts` (~80 lines):
  - `calculateCost(usage, pricing)` — computes `estimatedCostUsd` using DeepSeek pricing formula. Returns null if usage is null.
  - `formatCost(cost)` — formats to `$0.002145` style, 6 decimal places.
  - `formatTokenCount(tokens)` — formats to `1,234` style with thousand separators.
  - No Node.js, Electron, or React imports. Pure functions only.

- Extended `shared/ai/modelPricing.ts`:
  - `ModelPricing` interface: `inputPricePerMillionTokens`, `outputPricePerMillionTokens`.
  - `DEFAULT_MODEL_PRICING`: input 0.14, output 0.28 (DeepSeek).
  - `getModelPricing(provider, model)`: falls back to DeepSeek defaults for unknown providers/models.

**Shared Types (shared/types.ts)**
- Added `TokenUsage` interface: `promptTokens`, `completionTokens`, `totalTokens`, `estimatedCostUsd` (all nullable).
- Added `ConversationUsageSummary` interface: `totalPromptTokens`, `totalCompletionTokens`, `totalTokens`, `totalCostUsd`.
- Extended `AIConversationMessage` with optional usage fields.
- Extended `AIConversation` with aggregate usage fields.
- Extended `WorkspaceApi` with `getUsageSummary`.

**Database (database/aiConversationRepository.ts)**
- Safe `ALTER TABLE IF NOT EXISTS` migrations:
  - `ai_conversation_messages`: `promptTokens INTEGER NULL`, `completionTokens INTEGER NULL`, `totalTokens INTEGER NULL`, `estimatedCostUsd REAL NULL`.
  - `ai_conversations`: `totalPromptTokens INTEGER NOT NULL DEFAULT 0`, `totalCompletionTokens INTEGER NOT NULL DEFAULT 0`, `totalTokens INTEGER NOT NULL DEFAULT 0`, `totalCostUsd REAL NOT NULL DEFAULT 0`.
- `addMessage()` accepts optional usage fields.
- `recalculateConversationUsage(conversationId)` — SQL `SUM(COALESCE(...))` aggregation.
- `getConversationUsage(conversationId)` — returns `ConversationUsageSummary`.
- Aggregate recalculated after assistant message insert and message deletion.

**IPC (main/ipc/aiConversationHandlers.ts)**
- Added `conversation:getUsageSummary` — thin 3-line handler delegating to repository.

**Preload (preload/index.ts)**
- Exposed `aiConversations.getUsageSummary(conversationId)`.

**UI (renderer/AIWorkspaceWindow.tsx)**
- Assistant message footer: `{formattedTokens} tokens · {formattedCost}` — shown only when usage data exists.
- Conversation summary near header: `累计 {formattedTokens} tokens · {formattedCost}` — hidden when aggregate is zero.
- Preserved Chinese UI style and existing conversation sidebar behavior.

**Tests (52 new/updated tests)**
- `costCalculator.test.ts` (20 tests): correct DeepSeek cost calculation, zero tokens, null usage, formatTokenCount, formatCost, missing usage fields.
- `modelPricing.test.ts` (14 tests): DeepSeek defaults, unknown model fallback, unknown provider fallback.
- `aiConversationRepository.test.ts` (50 tests, +7 from baseline): usage field persistence, aggregation, null=0, recalculate on delete.
- `aiWorkspaceWindow.test.ts` (29 tests, +11 from baseline): usage footer display, hidden when null, conversation summary, zero aggregate hidden.

### Phase 2-D-1: Conversation Persistence
(unchanged from previous version)

### Phase 2-B: Knowledge Vault Usability
(unchanged from previous version)

### Phase 2-C-0: AI Provider Abstraction
(unchanged from previous version)

### Phase 2-D-0: Sidebar AI Workspace Entry
(unchanged from previous version)

### Phase 2-D-0.5: AI and Architecture Stabilization
(unchanged from previous version)

## 8. Recent Fixes (Phase 2-D-1 / Phase 2-D-2 Stability)

### Repository Fix: workspaceId sentinel normalization
- **File**: `database/aiConversationRepository.ts`
- **Issue**: UI passes `-1` to mean "workspace-less", but raw SQL `WHERE workspaceId = ?` with `-1` would not match `IS NULL`. The in-memory JS filter was removed to let SQL handle filtering natively.
- **Fix**: Added `normalizeWorkspaceId()` convert `-1` to `null` before any SQL query. Added proper `IS NULL` vs `= ?` SQL for workspace-less vs scoped queries.

### Type Fix: Circular import in shared/ai/types.ts
- **File**: `shared/ai/types.ts`
- **Issue**: Imported `ModelPricing` from `./modelPricing` (same directory) but `modelPricing.ts` re-imported from `./types`, creating a circular reference.
- **Fix**: Corrected import path — `ModelPricing` is imported from `shared/types` (the central shared types module), not from the local ai types module.

### Test Fix: Mock SQL filtering
- **File**: `tests/aiConversationRepository.test.ts`
- **Issue**: Mock always returned all rows regardless of SQL WHERE clause, causing the `listConversations filters correctly` test to receive 3 rows instead of 1.
- **Fix**: Mock now inspects SQL text to return only rows matching the WHERE clause pattern (`IS NULL` vs `= ?`), simulating proper SQL-level filtering.

### Cost Calculator: roundTo6 helper added
- **File**: `shared/ai/costCalculator.ts`
- **Issue**: Floating point precision caused cost values like `0.00042000000000000005` instead of `0.000420`.
- **Fix**: Added `roundTo6` helper that rounds to 6 decimal places using `Math.round(value * 1e6) / 1e6`.

*Last updated: 2026-05-20 02:55 CST*

---

## 9. Roadmap

See [NEXT_STEPS.md](./NEXT_STEPS.md) for the full feature roadmap and upcoming phases.
