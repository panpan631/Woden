# Workspace Drawer — Project Status

> **Version**: v9 Phase 2-D-0.5 (2026-05-20)
> **Validation**: TypeScript clean ✅ | Tests 306/306 passing ✅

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

---

## 2. Current Focus

**Current version:** v9 Phase 2-D-0.5 completed

**Current focus:** Phase 2-D-1 Conversation Persistence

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
│   └── aiConversationHandlers.ts  # IPC channel stubs only, no database or business logic — full implementation is Phase 2-D-1
├── preload/
│   └── index.ts               # contextBridge API exposure
├── renderer/
│   ├── App.tsx                # App shell + routing (~200 lines)
│   ├── AiChatPage.tsx         # AI chat page
│   ├── SettingsPage.tsx       # Settings page
│   ├── WorkspaceFormPage.tsx  # Wizard form (5-step)
│   ├── AIWorkspaceWindow.tsx  # Independent AI Workspace window (streaming)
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
│   └── vaultRepository.ts     # Vault DB CRUD + search (~260 lines)
├── shared/
│   ├── types.ts               # Shared types
│   ├── validation.ts          # Workspace validation
│   ├── ai/                    # Shared AI types (framework-agnostic)
│   │   ├── types.ts           # AI type definitions
│   │   ├── contextBuilder.ts  # Context builder (~150 lines)
│   │   ├── contextBudgetManager.ts  # Priority budget manager
│   │   ├── buildWorkspacePrompt.ts  # Prompt assembly
│   │   └── enrichUrls.ts      # URL classification (~40 services)
│   └── electron-api.d.ts      # window.workspace types
├── tests/
│   └── ... (23 files, 306 tests)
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
| `main/services/ai/aiClient.ts` | ~120 | 300 | ✅ |
| `main/services/ai/context.ts` | ~200 | 400 | ✅ |
| `main/services/ai/providers/deepseekProvider.ts` | ~230 | 400 | ✅ |
| `main/ipc/aiHandlers.ts` | ~170 | 300 | ✅ |
| `main/ipc/vaultHandlers.ts` | ~80 | 300 | ✅ |
| `main/ipc/aiWorkspaceHandlers.ts` | ~50 | 300 | ✅ |

---

## 5. Test Coverage

### Test Files (23 total, 306 tests passing)

| File | Tests | Area |
|------|-------|------|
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
| `npx vitest run` | ✅ 306/306 pass (23 files) |

---

## 7. Recently Completed (v9 Phases)

### Phase 2-B: Knowledge Vault Usability
1. **Real File Names** — File entries show basename (e.g. `report.pdf`) as title. Absolute path stored in `sourcePath`. File extension preserved in displayed name.
2. **Content Preview** — Parsed text content truncated at 5,000 characters with "内容过长，已截断" message. Clear user-friendly errors for missing parser dependencies (pdf-parse, mammoth).
3. **Note Editing** — Full note editor with title, tags, and content fields. Save/Cancel buttons. Ctrl/Cmd + S keyboard shortcut. Unsaved changes warning before switching items.
4. **Search UX** — Search across title, tags, and content with `<mark>` highlighting. Result count displayed. Empty state explains how to add files, URLs, and notes.
5. **Reparse File** — "重新读取" button for file items. Calls `fileParser.parseFile()`, updates content and `updatedAt`. Success/failure feedback via alert.
6. **Delete Confirmation** — `window.confirm("确定要删除「xxx」吗？此操作不可恢复。")` before deletion.
7. **Ask AI Integration** — Injects title, tags, and full content into AI context. Reuses existing `sendDeepSeekMessage` via IPC. Response displayed in preview pane with error handling.
8. **Tag UX** — Comma-separated tag editing. Normalization: trim, remove empty, deduplicate case-insensitively. Clickable tags filter results. Tag editor dialog with preview.
9. **Repository Enhancements** — `reparseFile()`, `updateContent()`, `listTags()`, `searchByTag()` methods added. All SQL contained within `vaultRepository.ts`.

### Phase 2-C-0: AI Provider Abstraction
1. **Shared AI Types** — Framework-agnostic `AIMessage`, `AIOptions`, `AIResponse`, `AIStreamChunk`, `AIErrorCode`, `AIProvider`, `AIProviderInterface`. No Node.js imports.
2. **AIClient** — Singleton with `send()`, `ask()`, `stream()`. Provider registry with lazy-loaded factories. Streaming fallback.
3. **DeepSeek Provider** — Full implementation with error code mapping, SSE streaming, rate limit retry.
4. **Context Manager** — Session CRUD, message operations, auto-trimming. Singleton API.
5. **AI IPC Handlers** — Thin delegation for all AI channels. `vault:askAi` handler injects full item context.
6. **AIClient Tests** — 18 tests covering constructor, send delegation, ask with system prompt, stream delegation and fallback, singleton lifecycle, provider registration, unknown provider errors, streaming chunk progressive callbacks, abort signal stopping stream, and error events.

### Phase 2-D-0: Sidebar AI Workspace Entry (Independent Window)
1. **Sidebar "AI 工作台" Entry** — Added `Bot` icon nav item below "知识库" in the sidebar. Opens the independent AI Workspace window with workspaceId=-1 (no workspace context).
2. **Workspace-Less Support** — `main/windows/aiWorkspaceWindow.ts` updated to use key `-1` as singleton for no-workspace windows, preventing duplicate windows.
3. **Header Label** — `renderer/AIWorkspaceWindow.tsx` header shows "当前工作空间：无" when workspaceId=0 or -1, providing clear feedback to the user.
4. **Session Isolation** — The workspace-less window is independently tracked with key -1 in the window registry, separate from any workspace-specific instances.
5. **Backward Compatible** — The existing `openAiWorkspaceWindow(workspaceId, label)` contract is unchanged. Sidebar entry simply passes `-1` and `"无"`.
6. **Clean Integration** — No new packages, no preload API changes, no configuration changes. Reuses existing aiWorkspace:open IPC handler and window management.

### Phase 2-D-0.5: AI and Architecture Stabilization
1. **sendDeepSeekMessage Migration** — All direct `sendDeepSeekMessage` call sites migrated to `AIClient`. The original `main/deepseek.ts` preserved as `@deprecated` compatibility wrapper. Business code now uses `AIClient` or AI IPC abstraction.
   - `vault:askAi` handler → routes through `AIClient`
   - `workspace:askAi` / AI Workspace chat → routes through `AIClient`
   - `AiChatPage` → uses streaming via `window.workspace.ai.startStream/onStreamChunk`
2. **Streaming Output Wired** — SSE streaming wired into:
   - `renderer/AIWorkspaceWindow.tsx` — streaming content appended progressively
   - `renderer/AiChatPage.tsx` — streaming with chunk accumulation, stop button, partial result on error
   - `renderer/KnowledgeVaultPage.tsx` — Ask AI flow uses streaming via `vaultAskAiStream`
3. **KnowledgeVaultPage Split** — Extracted into standalone components:
   - `renderer/components/vault/ContentPreview.tsx`
   - `renderer/components/vault/NoteEditor.tsx`
   - `renderer/components/vault/TagInput.tsx`
   - `renderer/components/vault/TagEditorDialog.tsx`
   - `renderer/components/vault/VaultSearchResults.tsx`
   - `renderer/components/vault/VaultItemList.tsx`
   - `renderer/components/vault/vaultUtils.tsx`
   - `renderer/components/vault/highlightText.tsx`
   - `renderer/components/vault/AddItemDialog.tsx`
   - KnowledgeVaultPage.tsx reduced from ~580 lines to ~190 lines
4. **IPC Size Cleanup** — `main/ipc.ts` reduced from ~490 lines to ~40 lines of orchestration only. Handlers extracted into:
   - `main/ipc/vaultHandlers.ts` — vault CRUD and search handlers
   - `main/ipc/aiHandlers.ts` — AI send/ask/stream handlers
   - `main/ipc/aiWorkspaceHandlers.ts` — AI workspace window handlers
   - `main/ipc/aiConversationHandlers.ts` — conversation persistence (future use)
5. **Test Suite Expanded** — New test files added:
   - `tests/deepseekCompat.test.ts` (5 tests) — compatibility wrapper preserves behavior
   - `tests/VaultComponents.test.tsx` (9 tests) — extracted vault components render correctly
   - `tests/ipcRegistration.test.ts` (5 tests) — no duplicate IPC registrations
   - `tests/aiClient.test.ts` extended from 14 to 18 tests — streaming and abort coverage

---

*Last updated: 2026-05-19 23:50 CST*
