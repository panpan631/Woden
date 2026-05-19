# Workspace Drawer — Project Status

> **Version**: v9 Phase 2-D-1 (2026-05-20)
> **Validation**: TypeScript clean ✅ | Tests 349/349 passing ✅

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

---

## 2. Current Focus

**Current version:** v9 Phase 2-D-1 completed

**Current focus:** Phase 2-D-2 Token and Cost Tracking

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
| Token/cost tracking | P2 | Phase 2-D-2 |
| Model switching | P3 | No UI for model switching |
| Export conversations | P3 | Not implemented |
| Image/multimodal support | P4 | Not implemented |
| Cloud sync | P4 | Not implemented |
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
│   └── aiConversationHandlers.ts  # Conversation persistence IPC handlers (10 channels)
├── preload/
│   └── index.ts               # contextBridge API exposure + aiConversations API
├── renderer/
│   ├── App.tsx                # App shell + routing (~200 lines)
│   ├── AiChatPage.tsx         # AI chat page
│   ├── SettingsPage.tsx       # Settings page
│   ├── WorkspaceFormPage.tsx  # Wizard form (5-step)
│   ├── AIWorkspaceWindow.tsx  # Independent AI Workspace window (streaming + conversation sidebar)
│   ├── KnowledgeVaultPage.tsx # Vault UI (~190 lines, state + IPC orchestration)
│   ├── workspaceForm.ts       # Form state types + transforms
│   ├── components/
│   │   ├── ui/card.tsx        # Premium Card component
│   │   ├── WorkspaceCard.tsx  # Compact premium card (~200 lines)
│   │   ├── WorkspaceContextPanel.tsx  # AI context panel
│   │   ├── ToolBuilder.tsx    # Tool editor
│   │   └── ...
│   └── styles.css             # Tailwind styles
├── database/
│   ├── workspaceRepository.ts # Workspace DB CRUD (~200 lines)
│   ├── vaultRepository.ts     # Vault DB CRUD + search (~260 lines)
│   └── aiConversationRepository.ts  # AI conversation persistence (~280 lines)
├── shared/
│   ├── types.ts               # Shared types (includes AIConversation types)
│   ├── validation.ts          # Workspace validation
│   ├── ai/                    # Shared AI types (framework-agnostic)
│   │   ├── types.ts           # AI type definitions
│   │   ├── contextBuilder.ts  # Context builder (~150 lines)
│   │   ├── contextBudgetManager.ts  # Priority budget manager
│   │   ├── buildWorkspacePrompt.ts  # Prompt assembly
│   │   └── enrichUrls.ts      # URL classification (~40 services)
│   └── electron-api.d.ts      # window.workspace types (includes aiConversations)
├── tests/
│   └── ... (24 files, 349 tests)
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
| `renderer/App.tsx` | ~200 | 400 | ✅ |
| `renderer/KnowledgeVaultPage.tsx` | ~190 | 500 | ✅ |
| `renderer/components/WorkspaceCard.tsx` | ~200 | 400 | ✅ |
| `database/vaultRepository.ts` | ~260 | 400 | ✅ |
| `database/workspaceRepository.ts` | ~200 | 400 | ✅ |
| `database/aiConversationRepository.ts` | ~280 | 400 | ✅ |
| `main/services/ai/aiClient.ts` | ~120 | 300 | ✅ |
| `main/services/ai/context.ts` | ~200 | 400 | ✅ |
| `main/services/ai/providers/deepseekProvider.ts` | ~230 | 400 | ✅ |
| `main/ipc/aiHandlers.ts` | ~170 | 300 | ✅ |
| `main/ipc/vaultHandlers.ts` | ~80 | 300 | ✅ |
| `main/ipc/aiWorkspaceHandlers.ts` | ~50 | 300 | ✅ |
| `main/ipc/aiConversationHandlers.ts` | ~100 | 300 | ✅ |

---

## 5. Test Coverage

### Test Files (24 total, 349 tests passing)

| File | Tests | Area |
|------|-------|------|
| `aiConversationRepository.test.ts` | 43 | AI conversation persistence (new in 2-D-1) |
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
| `aiWorkspaceWindow.test.ts` | 18 | AI Workspace Window |
| `deepseekCompat.test.ts` | 5 | DeepSeek compatibility wrapper |
| `VaultComponents.test.tsx` | 9 | Extracted vault components |
| `ipcRegistration.test.ts` | 5 | IPC registration verification |

---

## 6. Validation Results

| Command | Status |
|---------|--------|
| `npx tsc -p tsconfig.node.json --noEmit` | ✅ Clean (0 errors) |
| `npx tsc -p tsconfig.json --noEmit` | ✅ Clean (0 errors) |
| `npx vitest run` | ✅ 349/349 pass (24 files, +43 from 306 baseline) |

---

## 7. Recently Completed (v9 Phases)

### Phase 2-D-1: Conversation Persistence

**Database**
- Added `database/aiConversationRepository.ts` (~280 lines) with two SQLite tables:
  - `ai_conversations` — id, workspaceId (nullable), title, model, createdAt, updatedAt, lastOpenedAt
  - `ai_conversation_messages` — id, conversationId (FK with CASCADE), role, content, createdAt
  - Indexes: workspaceId, lastOpenedAt, conversationId, createdAt
  - All SQL contained in repository boundary; follows existing async factory/resource pattern

**IPC**
- Added `main/ipc/aiConversationHandlers.ts` with 10 thin handlers (1–5 lines each):
  - `conversation:list`, `conversation:get`, `conversation:create`, `conversation:updateTitle`
  - `conversation:delete`, `conversation:listMessages`, `conversation:addMessage`
  - `conversation:deleteMessages`, `conversation:getLastActive`, `conversation:touch`
  - No duplicate IPC registration; each channel registered exactly once

**Preload**
- Exposed `window.workspace.aiConversations.*` API with all 10 methods
- Renderer remains free of Electron/Node/database logic

**Shared Types**
- Added `AIConversation`, `AIConversationMessage`, `AIConversationCreateInput`, `AIConversationUpdateInput`, `AIConversationApi` to `shared/types.ts`
- No Node/Electron imports in shared

**UI (AIWorkspaceWindow.tsx)**
- Left conversation sidebar with list and timestamps
- "新建对话" button for creating new conversations
- Active conversation highlight
- Rename conversation (inline or dialog)
- Delete conversation with confirmation dialog
- Restore last active conversation on window open
- Auto-save user messages on send
- Auto-save assistant messages when streaming completes or is stopped
- Workspace-scoped conversation list (from Workspace Card vs sidebar "AI 工作台")
- Auto-title generated from first user message (first 40 characters, local only, no IPC)

**Tests (43 new)**
- Repository: create/list/get/delete conversations
- Repository: add/list/delete messages
- Repository: rename conversation
- Repository: last active restore
- Repository: workspace scoping (workspaceId=1 vs 2 vs null)
- Repository: workspace-less scoping (workspaceId=null isolation)
- Auto-title: pure function test (truncation, empty, whitespace, ellipsis)
- IPC: channel registration, handler signatures, delegation contract
- UI state: active conversation tracking, message loading, delete flow, stop generation preservation

### Phase 2-B: Knowledge Vault Usability
(unchanged from previous version)

### Phase 2-C-0: AI Provider Abstraction
(unchanged from previous version)

### Phase 2-D-0: Sidebar AI Workspace Entry
(unchanged from previous version)

### Phase 2-D-0.5: AI and Architecture Stabilization
(unchanged from previous version)

## 8. Recent Fixes (Phase 2-D-1 Stability)

### Repository Fix: workspaceId sentinel normalization
- **File**: `database/aiConversationRepository.ts`
- **Issue**: UI passes `-1` to mean "workspace-less", but raw SQL `WHERE workspaceId = ?` with `-1` would not match `IS NULL`. The in-memory JS filter was removed to let SQL handle filtering natively.
- **Fix**: Added `normalizeWorkspaceId()` convert `-1` to `null` before any SQL query. Added proper `IS NULL` vs `= ?` SQL for workspace-less vs scoped queries.
- **Tests affected**: Workspace scoping tests now validate SQL-level filtering correctly.

### Type Fix: Circular import in shared/ai/types.ts
- **File**: `shared/ai/types.ts`
- **Issue**: Imported `ModelPricing` from `./modelPricing` (same directory) but `modelPricing.ts` re-imported from `./types`, creating a circular reference.
- **Fix**: Corrected import path — `ModelPricing` is imported from `shared/types` (the central shared types module), not from the local ai types module.

### Test Fix: Mock SQL filtering
- **File**: `tests/aiConversationRepository.test.ts`
- **Issue**: Mock always returned all rows regardless of SQL WHERE clause, causing the `listConversations filters correctly` test to receive 3 rows instead of 1.
- **Fix**: Mock now inspects SQL text to return only rows matching the WHERE clause pattern (`IS NULL` vs `= ?`), simulating proper SQL-level filtering.

*Last updated: 2026-05-20 01:07 CST*

---

## 9. Roadmap

See [NEXT_STEPS.md](./NEXT_STEPS.md) for the full feature roadmap and upcoming phases.
