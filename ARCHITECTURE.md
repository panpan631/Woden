# Gizmo — Architecture Boundary Document

> **Status**: Living document — update when directory structure or boundary rules change.

---

## 1. Directory Boundaries

### Phase Skill-1.6 + AI-Provider Files

New:
- `database/aiProviderRepository.ts` — SQLite repository for `ai_providers`.
- `main/aiProviderSettings.ts` — active Provider settings adapter with legacy fallback.
- `main/ipc/aiProviderHandlers.ts` — thin IPC handlers for `aiProvider:*`.
- `renderer/AIProviderPage.tsx` — AI Provider management page.
- `tests/aiProviderRepository.test.ts` — required AI Provider repository tests.
- `tests/aiProviderRepository.extra.test.ts` — additional migration and edge-case tests.
- `tests/skillCategory.test.ts` — required skill category repository tests.

Modified:
- `database/skillCategoryRepository.ts` — local persistence and built-in category protection.
- `database/aiConversationRepository.ts` — `isPinned` conversation field and pin/unpin repository methods.
- `main/index.ts` — startup registration for skill categories and AI Provider repository.
- `main/ipc/aiHandlers.ts` and `main/ipc/aiWorkspaceHandlers.ts` — AI calls read the active Provider settings first.
- `main/ipc/aiConversationHandlers.ts` — `conversation:pin` and `conversation:unpin`.
- `preload/index.ts` — exposes `aiProviders` and conversation pin/unpin APIs.
- `shared/types.ts` and `shared/ai/types.ts` — AI Provider and conversation API surface.
- `renderer/App.tsx` — adds the `AI 配置` navigation entry.
- `renderer/SettingsPage.tsx` — old model configuration replaced by navigation to `AI 配置`.
- `renderer/SkillsPage.tsx` — editable category filter bar.
- `renderer/components/skills/SkillFormRenderer.tsx` — vertical product thinking workflow.
- `renderer/components/skills/SkillTabContentViewer.tsx` — passes project lifecycle callbacks to the form renderer.
- `renderer/AIWorkspaceWindow.tsx` — conversation favorite/pin controls and direct UTF-8 text.

### Phase Skill-1.7 Files

New:
- `renderer/components/ai/MarkdownRenderer.tsx` — Markdown and code-block renderer for AI replies.
- `renderer/components/skills/skillPromptBuilder.ts` — pure prompt/background/placeholder helpers for the product thinking framework.
- `main/services/backupServiceHelpers.ts` — backup schema normalization and import/upsert helpers.
- `main/ipc/settingsHandlers.ts` — application settings IPC for login item, minimize-to-tray, theme/language placeholders, and font size.
- `tests/backup.test.ts` — v9 backup rule tests for full/selective export, preview, merge, and overwrite.

Modified:
- `main/services/backupService.ts` — v9 backup structure, selective export, import preview, merge/overwrite mode, AI Provider API key sanitization.
- `main/ipc/backupHandlers.ts` — native save/open dialog integration for v9 backups.
- `shared/backupTypes.ts` — v9 backup schema and import/export option types.
- `database/skillProjectRepository.ts` — clear-all helper for overwrite import.
- `database/aiProviderRepository.ts` — clear-custom helper for overwrite import.
- `database/aiConversationRepository.ts`, `main/ipc/aiConversationHandlers.ts`, `preload/index.ts`, `shared/types.ts` — single-message delete API for AI retry.
- `renderer/AIWorkspaceWindow.tsx` — AI message Markdown/copy/retry/export improvements.
- `renderer/SettingsPage.tsx` — application/display/shortcut settings and backup dialogs.
- `renderer/components/skills/SkillFormRenderer.tsx` — background-first flow, loading state, chapter AI, full Prompt export.

| Directory | Responsibility | Allowed Imports | Banned Imports |
|-----------|---------------|----------------|----------------|
| `renderer/` | UI components, pages, styling | `react`, `lucide-react`, `framer-motion`, `shared/` types | `fs`, `path`, `electron`, `os`, `child_process`, `better-sqlite3`, `sql.js` |
| `main/` | Electron main process, IPC, system services | `electron`, Node.js builtins, `database/`, `shared/`, `main/services/`, `main/platform/` | React, renderer code |
| `main/services/` | Business logic (no IPC direct) | `shared/`, `main/platform/`, Node.js builtins | `electron` IPC, renderer |
| `main/platform/` | OS-specific adapters (Windows/macOS/Linux) | `shared/`, Node.js builtins | Platform-specific code from wrong OS |
| `main/ipc.ts` | IPC handler registration only | Thin delegation to services | Business logic, SQL queries |
| `preload/` | contextBridge exposure | `electron` (contextBridge, ipcRenderer) | Node.js APIs, renderer code |
| `shared/` | Types and pure functions only | Nothing (standalone module) | `fs`, `path`, `electron`, `sql.js`, `better-sqlite3`, any Node.js/Electron API |
| `database/` | Repository layer (data access) | `sql.js`, `better-sqlite3`, `shared/`, Node.js builtins | IPC, renderer, React |
| `tests/` | All test files | Any module (mocked) | Production-only dependencies |

---

## 2. IPC Rules

- **IPC handlers must remain thin.** Each handler should be a 1–5 line function that delegates to a service.
- **No business logic** inside IPC handlers. Business rules belong in `main/services/`.
- **No SQL queries** inside IPC handlers. Queries belong in `database/` repositories.
- **No UI logic** inside IPC handlers. UI concerns belong in `renderer/`.
- New IPC channels must be registered in exactly 3 places:
  1. `shared/types.ts` — `WorkspaceApi` interface
  2. `preload/index.ts` — `contextBridge.exposeInMainWorld()`
  3. `main/ipc.ts` — `ipcMain.handle()`
- If `main/ipc.ts` exceeds **500 lines**, split into `main/ipc/workspaceHandlers.ts`, `main/ipc/chatHandlers.ts`, `main/ipc/vaultHandlers.ts`, etc.

---

## 3. Renderer Rules

- **Renderer cannot import `fs`, `path`, `electron`, `sql.js`, or `better-sqlite3` directly.**
- Renderer must access system features **only through `window.workspace`** (preload API).
- File system operations (read, write, pick dialog) must go through IPC.
- All AI context assembly must use the `buildWorkspaceContext()` IPC call.
- Renderer components should be kept under **400 lines** per file. Split into sub-components when exceeded.

---

## 4. Shared Rules

- `shared/` directory contains **only**:
  - TypeScript type definitions (`types.ts`, `validation.ts`)
  - Type declarations for third-party modules (`pdf-parse.d.ts`, `mammoth.d.ts`, `electron-api.d.ts`)
  - **Pure functions only** — no side effects, no I/O, no Node.js/Electron APIs
- Files in `shared/` must be usable from both `main/` and `renderer/`.
- No `import` from `node:*`, `electron`, `react`, or any package that requires Node.js runtime.

---

## 5. New Feature Template

For every new feature, follow this structure:

```
shared/types/<feature>.ts       — Types (if feature-specific types are needed)
shared/<feature>.ts             — Pure functions (if any)
main/services/<feature>Service.ts   — Business logic
main/ipc/<feature>Handlers.ts        — IPC handlers (only if ipc.ts would exceed 500 lines)
renderer/pages/<FeaturePage>.tsx     — Page component
renderer/components/<feature>/       — Feature-specific sub-components (if more than 1)
tests/<feature>.test.ts              — Unit/integration tests
```

### Example: Context Budget Manager

```
shared/ai/contextBudgetManager.ts    — Pure function for budget management
tests/contextBudgetManager.test.ts   — Unit tests
```

### Example: Skill Hub (Phase Skill-1)

```
shared/skills/types.ts                      — SkillDefinition, SkillField, SkillMode, SkillConfig, SkillMeta, SkillTab, SkillProjectRecord, FormField, FormStep, SkillFormData
shared/skills/builtins/pmThinking.ts        — PM思考框架原生配置（13 build fields + 7 analyze fields + prompt template）
database/skillRepository.ts                 — SQLite CRUD for skills (Phase Skill-0)
database/skillProjectRepository.ts          — SQLite CRUD for skill projects (Phase Skill-1)
main/ipc/skillHandlers.ts                   — skill:list, skill:get, skill:getEntryPath (Phase Skill-0)
main/ipc/skillProjectHandlers.ts            — skillProject:list/get/create/save/delete/rename/saveAiAnalysis/updateLastUsed/markCompleted (Phase Skill-1 + 1.5)
renderer/SkillsPage.tsx                     — Skill Hub page with tabbed multi-project workspace, card grid layout (Skill-1.5)
renderer/components/skills/SkillCard.tsx        — Skill card with icon, badge, description truncation, "✦ 已有分析" indicator
renderer/components/skills/SkillTabBar.tsx      — Multi-tab bar component
renderer/components/skills/SkillTabContentViewer.tsx — Tab content viewer
renderer/components/skills/SkillFormRenderer.tsx — Full product thinking framework: 13-step build mode + 7-dimension analyze mode, step-by-step wizard with progress bar, AI analysis per step, "生成完整分析" button, result page with export (Phase Skill-1.5 redesign)
renderer/utils/skillExport.ts               — Export utility: PDF, Word (.docx), TXT, Markdown, JSON (Phase Skill-1.5, ≤300行)
renderer/assets/pm_thinking.html                — Built-in Product Thinking HTML (retained, no longer loaded via iframe)
tests/skillRepository.test.ts              — 6 tests
tests/skillProjectRepository.test.ts       — 13 tests
tests/SkillsPage.test.tsx                  — 4 tests (multi-tab switching + loading state)
tests/skillExport.test.ts                  — 3 tests (TXT, Markdown, JSON export formats) (Phase Skill-1.5)
```

---

## 6. File Size Guidelines

| File Type | Preferred Limit | Action When Exceeded |
|-----------|----------------|----------------------|
| UI component (`.tsx`) | ≤ 400 lines | Extract sub-components |
| Service (`.ts` in `main/services/`) | ≤ 300 lines | Split into multiple services |
| IPC file (`main/ipc*.ts`) | ≤ 500 lines | Split into `main/ipc/*Handlers.ts` |
| Repository (`.ts` in `database/`) | ≤ 300 lines | Split by entity |
| Pure function module (`shared/*.ts`) | ≤ 500 lines | Split by concern |
| Test file | ≤ 300 lines | Split by component/feature |

---

## 7. Dependency Direction

```
renderer/ ──IPC──> preload/ ──contextBridge──> main/ ──> database/
                              main/ ──> main/services/ ──> main/platform/
                              main/ ──> shared/ (types, pure functions)
                              renderer/ ──> shared/ (types only)
```

- No circular dependencies.
- `shared/` depends on nothing.
- `main/services/` depends on `shared/` and `main/platform/` only.
- `database/` depends on `shared/` only.

---

## 8. Current Architecture Audit (2026-05-21)

### Files Within Guidelines

- ✅ `main/ipc.ts` — ~50 lines (orchestration only, handlers extracted)
- ✅ `main/ipc/skillHandlers.ts` — ~30 lines (Phase Skill-0: skill IPC channels)
- ✅ `main/ipc/skillProjectHandlers.ts` — ~70 lines (Phase Skill-1: skill project IPC channels)
- ✅ `shared/ai/contextBuilder.ts` — ~150 lines
- ✅ `shared/ai/costCalculator.ts` — ~80 lines
- ✅ `shared/ai/modelPricing.ts` — ~40 lines
- ✅ `shared/ai/modelCatalog.ts` — ~40 lines
- ✅ `shared/ai/conversationFormatter.ts` — ~100 lines
- ✅ `shared/skills/types.ts` — ~100 lines (Phase Skill-0 + Skill-1: SkillField, SkillMode, SkillConfig, SkillMeta, SkillTab, SkillProjectRecord, FormField, FormStep, SkillFormData)
- ✅ `shared/skills/builtins/pmThinking.ts` — ~220 lines (Phase Skill-1: PM Thinking native config)
- ✅ `database/skillRepository.ts` — ~90 lines (Phase Skill-0)
- ✅ `database/skillProjectRepository.ts` — ~180 lines (Phase Skill-1: skill_projects table CRUD)
- ✅ `renderer/App.tsx` — ~340 lines
- ✅ `renderer/SkillsPage.tsx` — ~95 lines (Phase Skill-1: tabbed multi-project)
- ✅ `renderer/components/skills/SkillCard.tsx` — ~50 lines (Phase Skill-0)
- ✅ `renderer/components/skills/SkillTabBar.tsx` — ~100 lines (Phase Skill-1: multi-tab bar)
- ✅ `renderer/components/skills/SkillTabContentViewer.tsx` — ~85 lines (Phase Skill-1: tab content viewer)
- ✅ `renderer/components/skills/SkillFormRenderer.tsx` — ~190 lines (Phase Skill-1: dynamic form renderer)
- ✅ `renderer/KnowledgeVaultPage.tsx` — ~190 lines
- ✅ `renderer/AIWorkspaceWindow.tsx` — ~480 lines
- ✅ `renderer/components/WorkspaceCard.tsx` — ~200 lines
- ✅ `renderer/components/onboarding/FirstRunOnboarding.tsx` — ~200 lines
- ✅ `database/vaultRepository.ts` — ~260 lines
- ✅ `database/workspaceRepository.ts` — ~200 lines
- ✅ `database/aiConversationRepository.ts` — ~350 lines
- ✅ `main/services/conversationExporter.ts` — ~60 lines
- ✅ `main/services/firstRunDetector.ts` — ~60 lines
- ✅ `main/ipc/aiHandlers.ts` — ~170 lines
- ✅ `main/ipc/vaultHandlers.ts` — ~80 lines
- ✅ `main/ipc/aiWorkspaceHandlers.ts` — ~50 lines
- ✅ `main/ipc/aiConversationHandlers.ts` — ~130 lines
- ✅ `main/ipc/onboardingHandlers.ts` — ~50 lines
- ✅ `main/ipc/updateHandlers.ts` — ~30 lines
- ✅ `main/services/updateChecker.ts` — ~80 lines

### Files That Exceed Guidelines

None currently exceed limits.

### Boundary Violations Found

None — all files respect the dependency direction rules.

### Phase Skill-1: 技能引擎重构 + 多标签

Added native skill engine and multi-tab support:

**New files**:
- `shared/skills/types.ts` extended with `SkillField`, `SkillMode`, `SkillConfig`, `SkillMeta`, `SkillTab`, `SkillProjectRecord`, `FormField`, `FormStep`, `SkillFormData`
- `shared/skills/builtins/pmThinking.ts` — PM Thinking Framework native configuration: 13 build-mode fields (textarea), 7 analyze-mode fields (textarea), prompt template with `{{变量名}}` placeholders
- `database/skillProjectRepository.ts` — `skill_projects` table: listProjects/getProject/createProject/updateProject/updateProjectFormData/renameProject/deleteProject. Filter by skillId. All SQL contained within repository boundary.
- `main/ipc/skillProjectHandlers.ts` — 6 thin IPC channels: `skillProject:list/get/create/save/delete/rename`. 1–5 lines per handler, delegates to repository.
- `renderer/components/skills/SkillTabBar.tsx` — Multi-tab bar with fixed "技能列表" tab (unclosable), dynamic skill project tabs (icon + name + × close), "+" button for new blank projects, inactive/active tab styling.
- `renderer/components/skills/SkillTabContentViewer.tsx` — Tab content viewer wrapping SkillFormRenderer. Receives skill/modeId/formData as props. Clean state-lifting pattern.
- `renderer/components/skills/SkillFormRenderer.tsx` — Dynamic form renderer from SkillConfig: mode switcher (build/analyze), field groups from SkillMode.fields, "生成 Prompt" button filling promptTemplate and copying to clipboard, "发送到 AI 工作台" button navigating to /ai route, auto-save with 500ms debounce to SQLite.

**Modified files**:
- `renderer/SkillsPage.tsx` — Multi-tab architecture: loads skills + projects concurrently, manages activeProjectId state, CRUD through IPC. Two views: skill list (no active project) and tabbed workspace (active project present). Each skill can be opened multiple times as independent projects.
- `preload/index.ts` — `window.workspace.skillProjects.*` exposed (list, get, create, save, delete, rename, updateFormData)
- `shared/types.ts` — `SkillProjectApi` interface added to `WorkspaceApi`

**Deleted files**:
- `renderer/components/skills/SkillViewer.tsx` — iframe-based viewer removed. `renderer/assets/pm_thinking.html` retained as static asset but no longer loaded via iframe. `getEntryPath` in skillRepository marked `@deprecated`.

**Tests**: `tests/skillProjectRepository.test.ts` (13 tests), `tests/SkillsPage.test.tsx` (4 tests)

### Phase Skill-0: Skill Hub Skeleton

Added Skill Hub infrastructure:
- `shared/skills/types.ts` — `SkillDefinition` and `SkillProject` interfaces. Pure types, no Node.js/Electron imports.
- `database/skillRepository.ts` — `initSkillDatabase()`, `listSkills()`, `getSkill()`, `createSkillProject()`, `listSkillProjects()`. All SQL contained within repository boundary.
- `main/ipc/skillHandlers.ts` — `skill:list`, `skill:get`, `skill:getEntryPath` thin IPC handlers.
- `shared/types.ts` — `SkillApi` interface, `skills` property on `WorkspaceApi`.
- `preload/index.ts` — `window.workspace.skills.list()`, `.get(id)`, `.getEntryPath(id)` exposed via contextBridge.
- `main/index.ts` — `initSkillDatabase()` called after DB init, `registerSkillHandlers()` in `app.whenReady()`.
- `renderer/SkillsPage.tsx` — Skill Hub page with left panel (skill list) and right panel (detail/launch).
- `renderer/components/skills/SkillCard.tsx` — Skill card with icon, name, description, category badge, 打开 button.
- `renderer/components/skills/SkillViewer.tsx` — Full-height iframe loading pm_thinking.html with 返回技能列表 button.
- `renderer/assets/pm_thinking.html` — Built-in Product Thinking standalone HTML tool.
- `renderer/App.tsx` — New "技能中心" nav item with Brain icon between 知识库 and 设置. Route: `/skills`.
- `tests/skillRepository.test.ts` — 6 tests covering list, get, built-in init, unknown id, entry path.
- `tests/SkillsPage.test.tsx` — 4 tests covering heading, skill card, 打开/返回 buttons.

### Phase Workspace-AI — Workspace-Scoped AI Conversations

**New files**:
- `main/ipc/aiWorkspaceHandlers.ts` — IPC handlers for `aiWorkspace:*` channels (stream start/stop, file pick, attachment parse, workspace context).
- `renderer/AIWorkspaceWindow.tsx` — Independent BrowserWindow chat UI with conversation sidebar, model selector, streaming, token tracking, export, and workspace context injection.

**Modified files**:
- `database/aiConversationRepository.ts` — Extended with `workspaceId` column on `conversations` table for workspace-scoped conversation isolation. Conversations created with `workspaceId=null` are global; conversations created with a specific `workspaceId` are scoped to that workspace.
- `main/windows/aiWorkspaceWindow.ts` — Opens independent BrowserWindow scoped to a specific workspace, passes `workspaceId` via URL hash params.
- `main/ipc/aiConversationHandlers.ts` — `conversation:list` and `conversation:create` accept `workspaceId` parameter.
- `main/index.ts` — Registers `aiWorkspace` IPC handlers at startup.
- `preload/index.ts` — Exposes `window.workspace.aiWorkspace.*` (startStream, stopStream, onStreamChunk, pickFiles, parseAttachment, buildWorkspaceContext) and `window.workspace.buildWorkspaceContext()`.
- `shared/types.ts` — `AIWorkspaceApi` interface added to `WorkspaceApi`, `ConversationUsageSummary` type, `getLastActive` API.
- `shared/ai/windowTypes.ts` — `AIWorkspaceStreamChunk` type for streaming responses.
- `renderer/components/WorkspaceCard.tsx` — AI button on workspace card opens the workspace-scoped AI window.
- `renderer/App.tsx` — Hash route `#/ai-workspace` loads AIWorkspaceWindow component.

**Data flow**:
```
WorkspaceCard AI button click
  → main/windows/aiWorkspaceWindow.ts opens BrowserWindow with ?workspaceId=X
  → AIWorkspaceWindow.tsx loads conversations filtered by workspaceId
  → User sends message → IPC → aiWorkspaceHandlers → aiClient stream
  → Stream chunks back → saved to DB with workspace-scoped conversation
  → All conversation list/filter/save operations use workspaceId parameter
```

**Conversation isolation**: Conversations have a `workspaceId` column. `conversation:list(workspaceId)` filters by workspaceId. `conversation:create(workspaceId)` sets the workspaceId on creation. Workspace-less (global) conversations use `workspaceId=null` and are accessible from the main AI chat page.

### Completed Refactors (Phase 2-D-0.5 / Phase 2-D-1)

1. ✅ **`main/ipc.ts` → split into handlers**: Now ~40 lines orchestrating registration only. Handlers extracted.

2. ✅ **`renderer/KnowledgeVaultPage.tsx` → split**: Reduced from ~580 to ~190 lines.

3. ✅ **`database/aiConversationRepository.ts` — added**: New repository with conversation + message tables.

4. ✅ **`renderer/AIWorkspaceWindow.tsx` — conversation sidebar**: Added left conversation sidebar.

---

## 9. Key Architectural Patterns

### Repository Pattern

All database access uses the repository pattern:
```ts
class SkillProjectRepository {
  open(): Promise<void>
  close(): Promise<void>
  listProjects(skillId?: string): SkillProjectRecord[]
  getProject(id: string): SkillProjectRecord | null
  createProject(id: string, skillId: string, tabLabel: string, modeId: string, formData?: string): SkillProjectRecord
  updateProject(id: string, data: Partial<SkillProjectRecord>): SkillProjectRecord | null
  updateProjectFormData(id: string, formData: string): SkillProjectRecord | null
  renameProject(id: string, tabLabel: string): SkillProjectRecord | null
  deleteProject(id: string): boolean
}
```

### Strategy Pattern (Platform)

Platform-specific code uses strategy pattern:
```ts
interface AppScanner {
  search(keyword: string): Promise<InstalledApp[]>
  refresh(): Promise<InstalledApp[]>
}
// Implementation per platform:
import("./windows/appScanner.js") // Windows
import("./macos/appScanner.js")   // macOS
import("./linux/appScanner.js")   // Linux
```

### Pure Functions (Shared)

All `shared/` code must be pure functions with deterministic output:
```ts
// ✅ Good: pure function
export function buildWorkspaceContext(workspace: Workspace, options?: Options): BuiltContext

// ❌ Bad: side effects
export function buildWorkspaceContext(workspace: Workspace): BuiltContext {
  const data = fs.readFileSync(...) // NO!
}
```

### Cost Tracking Rule

When adding a new AI provider or model (e.g. in `modelPricing.ts` or via a provider's `getModelPricing` override), you **must** update `shared/ai/modelPricing.ts` with the correct pricing for that model. If left unconfigured, costs will fall back to DeepSeek defaults and display inaccurate estimates in the UI.

---

## 10. Decision Records

### DR-001: Context Budget Manager (v9)

**Decision**: Replace simple tail-truncation in `contextBuilder.ts` with priority-based budgeting via `contextBudgetManager.ts`.

**Rationale**: Simple truncation could silently remove critical sections (like identity or AI context) while keeping less important sections (like tools or history). Priority-based budgeting ensures deterministic, predictable omission.

**Details**: Each section has a priority (1–9, 1=highest). When budget is exceeded, lower-priority sections are omitted first. Critical sections have a `minBudget` guarantee. Output includes `includedSources`, `omittedSources`, and `truncationWarnings`.

### DR-002: Platform Abstraction (v8)

**Decision**: Use strategy pattern with lazy async imports for platform-specific code.

**Rationale**: Allows compilation on all platforms without platform-specific dependencies at build time. Prevents runtime errors from missing platform modules.

### DR-003: SQLite via sql.js (v1)

**Decision**: Use `sql.js` (WASM SQLite) instead of `better-sqlite3`.

**Rationale**: `better-sqlite3` requires native compilation and caused build failures in early development. `sql.js` runs entirely in user space. The tradeoff is higher memory usage and no concurrent write support, which is acceptable for a single-user desktop app.

### DR-004: Windows Icon Embedding Fix (Phase 3-A)

**Problem**: electron-builder failed to embed custom icon into Woden.exe on Windows.
Root cause: electron-builder internally uses 7z to extract winCodeSign-2.6.0.7z,
which contains macOS symlinks (darwin/10.12/lib/libcrypto.dylib etc).
Windows users without SeCreateSymbolicLinkPrivilege cannot extract these symlinks,
causing the entire winCodeSign extraction to fail silently,
resulting in rcedit not running and the default Electron icon being retained.

**Solution**: Added scripts/prepare-electron-builder-win-cache.cjs
This script runs BEFORE electron-builder in the build:win pipeline:
1. Downloads winCodeSign-2.6.0.7z from GitHub (fallback: npmmirror)
2. Extracts to a temp directory
3. Copies only Windows-needed files (rcedit, signtool, windows-10, windows-6)
4. Skips all darwin/ symlink files entirely
5. Places result in electron-builder cache directory

**Result**: electron-builder finds pre-populated cache, skips download,
rcedit runs successfully, custom icon is embedded in Woden.exe.

**Affected files**:
- scripts/prepare-electron-builder-win-cache.cjs (new)
- package.json build:win script (prepend cache preparation step)

### DR-005: GitHub Push Configuration (Windows)

**Problem**: git push to GitHub fails on Windows with "Connection reset" or "Failed to connect to github.com port 443".

**Root cause**: GitHub is blocked in China. Requires proxy to push.

**Solution**:
1. Use MonoCloud or other proxy software
2. Set proxy port in Git config (MonoCloud default port: 7078):

   ```
   git config --global http.proxy http://127.0.0.1:7078
   git config --global https.proxy http://127.0.0.1:7078
   ```

3. Recommended node: Japan node (fastest for GitHub access)
4. After pushing, optionally unset proxy:
   ```
   git config --global --unset http.proxy
   git config --global --unset https.proxy
   ```

**Large file issue**:
GitHub has a 100MB file size limit.

---

## 11. Design System (Phase Design-System)

### Design Tokens

All colors and theme variables are centralized in `renderer/styles/tokens.css`:

| File | Purpose |
|------|---------|
| `renderer/styles/tokens.css` | All CSS custom properties (design tokens) for light & dark themes |
| `renderer/styles.css` | Imports tokens.css, adds Tailwind overrides, utility classes |

**Key principles**:
- No hard-coded colors in component CSS — use `var(--token-name)` only
- Light theme defined on `:root` and `:root.light`
- Dark theme defined on `:root.dark`
- Dark mode overrides use `html.dark` selector with `!important` for Tailwind class compat
- Backward-compatible aliases provided (e.g. `--accent`, `--border-color`, `--main-bg`)

### Token categories (87 variables per theme)
- Background hierarchy (5 levels): `--bg-app`, `--bg-primary`, `--bg-secondary`, `--bg-tertiary`, `--bg-hover`
- Sidebar: `--sidebar-bg`, `--sidebar-border`, `--sidebar-hover`, `--sidebar-active`, `--sidebar-text`, `--sidebar-text-active`
- Content/Card: `--content-bg`, `--content-border`, `--card-bg`, `--card-border`, `--card-shadow`, `--card-hover`
- Text hierarchy: `--text-primary`, `--text-secondary`, `--text-muted`, `--text-disabled`
- Input: `--input-bg`, `--input-border`, `--input-border-focus`, `--input-text`, `--input-placeholder`
- Buttons (3 variants): Primary, Secondary, Ghost — each with bg/text/hover/border
- Status colors: success, warning, error, info
- Spacing/Size: `--space-*` (1-8), `--text-*` (xs-2xl), `--radius-*` (sm-full), `--icon-*` (xs-xl)
- Layout: `--sidebar-width`, `--sidebar-collapsed`
- Animation: `--transition-fast`, `--transition-base`, `--transition-slow`
- Z-index layers: `--z-dropdown`, `--z-modal`, `--z-tooltip`, `--z-toast`

### Button system

Global button styles in `renderer/styles.css`:
- `button, .btn` — base reset (font-size, radius, transition, cursor)
- `.btn-primary`, `button[data-variant="primary"]` — primary action
- `.btn-secondary`, `button[data-variant="secondary"]` — secondary action
- `.btn-ghost`, `button[data-variant="ghost"]` — ghost/minimal action

---

## 12. Skill Hub Architecture Principles

未来 WD 支持 Skill Hub，承载面向不同岗位的 AI 技能工作流。

### 设计原则

1. **Skill 不是 Settings**
   - Settings 只放配置项
   - Skill Hub 是侧边栏一级工作入口，用户每天使用

2. **Skill 不是任意代码插件**
   - 早期 Skill 必须是声明式结构
   - 推荐结构：schema + form + prompt template + storage + AI action
   - 禁止导入任意 JS 执行代码

3. **Skill 不是 n8n 式节点编排**
   - 不在早期实现复杂 DAG、循环、条件分支
   - 避免把 WD 变成通用自动化平台

4. **Skill 不是 Dify 式 AI App Builder**
   - 不要求用户构建 AI 应用
   - Skill 应该开箱即用，面向具体工作场景

5. **Skill 必须复用 WD 现有能力**
   - AIClient、Conversation Persistence
   - Knowledge Vault、Export
   - Token/Cost Tracking、Backup/Restore

6. **Skill 数据隔离原则**
   - 每个 Skill 的数据存在独立的 skillProject 里
   - 不同 Skill 之间数据不共享
   - Skill 卸载后数据可选择保留或清除

### Phase Skill-1 架构

#### 多标签系统

```
SkillsPage.tsx
├── SkillTabBar (标签栏)
│   ├── "技能列表"标签 (固定，不可关闭)
│   ├── 动态标签 (技能图标 + 技能名 + × 关闭按钮)
│   └── "+" 按钮 (新建空白项目)
│
└── SkillTabContentViewer (内容区)
    └── SkillFormRenderer (动态表单渲染)
        ├── 模式切换器 (构建/分析模式)
        ├── 字段组 (从 SkillMode.fields 生成)
        ├── "生成 Prompt" 按钮
        ├── "发送到 AI 工作台" 按钮
        └── 自动保存 (500ms debounce)
```

#### 原生技能引擎类型系统

```ts
interface SkillConfig {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  modes: SkillMode[];
  meta?: SkillMeta;  // 预留，当前不使用
}

interface SkillMode {
  id: string;
  label: string;
  fields: SkillField[];
  promptTemplate: string;  // {{变量名}} 格式
}

interface SkillField {
  id: string;
  label: string;
  type: 'textarea' | 'text' | 'select';
  placeholder?: string;
  required?: boolean;
  promptVar: string;
}

interface SkillMeta {
  author?: string;
  authorId?: string;
  storeId?: string;
  signature?: string;
  publishedAt?: string;
  downloads?: number;
  price?: number;
}

interface SkillProjectRecord {
  id: string;
  skillId: string;
  tabLabel: string;
  modeId: string;
  formData: string;  // JSON string
  createdAt: string;
  updatedAt: string;
}
```

#### 数据流

```
用户编辑表单 → SkillFormRenderer → onFormChange callback
  → SkillsPage.updateFormData() → window.workspace.skillProjects.updateFormData()
  → IPC → skillProjectHandlers → skillProjectRepository
  → SQLite (skill_projects table)
  → 回传更新 → SkillsPage setProjects → UI re-render
```

### 安全边界
- renderer 不执行导入 Skill 中的任意代码
- imported Skill 只能声明表单、字段、Prompt 模板和动作
- 所有 AI 调用必须走 AIClient
- 所有持久化必须走 repository
- 所有系统能力必须走 IPC

---

## 13. Future Architecture — Roadmap Priorities (v1.0 Preparation)

The following architectural decisions and planned modules reflect the reprioritized roadmap,
where Phase Skill-2 (.wdskill import/export) has been deferred in favor of v1.0-critical capabilities.

### Multi-Provider AI Architecture (Phase AI-Provider Enhancement) ✅ IMPLEMENTED

**Decision**: Support 6 AI providers: DeepSeek, OpenAI, Anthropic, Gemini, OpenRouter, Ollama.

**Implemented Architecture**:
```
shared/ai/
  modelCatalog.ts           — ProviderMeta + AIModelOption for all 6 providers (27 models)
  errors.ts                 — AIError + user-facing error messages
  types.ts                  — AIProviderType, AIRequest, AIResponse, AIStreamChunk

main/services/ai/
  aiClient.ts               — Unified AIClient: selects adapter by provider.type
  providers/
    deepseekAdapter.ts      — (existing, retained) DeepSeek API adapter
    anthropicAdapter.ts     — Anthropic Messages API adapter (claude-sonnet-4-20250514)
    geminiAdapter.ts        — Gemini generateContent API adapter (gemini-2.0-flash)

database/
  aiProviderRepository.ts   — SQLite CRUD for ai_providers table
                              (type, name, apiKey, baseUrl, defaultModel, enabled, isBuiltIn, isDefault)

main/
  aiProviderSettings.ts     — Active provider resolver (reads default provider from DB)
  main/ipc/aiProviderHandlers.ts — Thin IPC: provider:list/get/save/update/delete/setDefault/test
  main/ipc/aiHandlers.ts    — IPC passes active provider type to AIClient
  main/index.ts             — Starts AIClient with active provider type

renderer/
  AIProviderPage.tsx        — Provider settings UI (create/edit/delete/enable/disable/set default/test)
  components/ai/
    ModelSelector.tsx       — Model dropdown grouped by provider
```

**Supported Providers & Adapters**:
| Provider | Adapter | Default Model | API Style |
|----------|---------|---------------|-----------|
| DeepSeek | deepseekAdapter | deepseek-chat | OpenAI-compatible |
| OpenAI | OpenAIAdapter (internal) | gpt-4o | OpenAI |
| Anthropic | anthropicAdapter | claude-sonnet-4-20250514 | Anthropic Messages |
| Gemini | geminiAdapter | gemini-2.0-flash | Gemini generateContent |
| OpenRouter | OpenAIAdapter | openai/gpt-4o | OpenAI-compatible |
| Ollama | OpenAIAdapter | llama3 | OpenAI-compatible v1 |

**Key properties**:
- Each provider implements: sendMessage(), streamMessage(), listModels()
- AIClient selects the correct adapter based on provider.type
- Provider metadata defined in static PROVIDER_META registry
- API keys encrypted via main/services/security/apiKeyStorage.ts
- User-facing errors: Invalid API Key, Network Error, Provider Unavailable, Model Not Found

### Knowledge Vault × Skill Integration Architecture ✅ IMPLEMENTED (v9-vault-skill-integration)

**Decision**: Allow Skill projects to reference Knowledge Vault content, and enable AI output
to be saved directly to the Vault.

**Implemented Architecture**:
```
shared/ai/
  vaultContext.ts           — Pure helpers: buildSkillVaultContext(), formatVaultNotesForPrompt()

shared/skills/
  types.ts                  — Extended SkillExecuteRequest.vaultNoteIds, added VaultNoteBrief

main/ipc/
  vaultHandlers.ts          — Added vault:getBatch handler (accepts id[])
  skillExecutionHandlers.ts — Skill execution fetches vault notes, injects into prompt

main/services/
  skillExecutor.ts          — Accepts optional vaultContext param, prepends to prompt

preload/
  index.ts                  — Exposes window.workspace.vaultGetBatch(ids[])

renderer/components/skills/
  VaultContextSelector.tsx  — Multi-select Vault note picker with search + tags
  SkillHubDetail.tsx        — Vault selector above run button, onSaveToVault callback
  SkillResultRenderer.tsx   — "Save to Vault" button in result area
```

**Data flow**:
```
User selects Vault notes in SkillHubDetail
  → VaultContextSelector ← vault:list IPC
  → selectedIds stored in component state
  → Skill execution sends vaultNoteIds in SkillExecuteRequest
  → main/ipc/skillExecutionHandlers fetch notes via vaultRepository.getBatch(ids)
  → buildSkillVaultContext() assembles [Knowledge Vault Context] block
  → prepended to Skill prompt before AI call
  → AI output displayed in SkillResultRenderer
  → "Save to Vault" button → vault:create IPC → creates note with skill result metadata
```

### Skill Package Specification Draft (Deferred Implementation)

**Decision**: Phase Skill-2 (.wdskill import/export) is deferred. Only the package format
specification will be drafted as documentation. No import/export UI, no Store integration,
no community sharing features will be implemented at this stage.

**Scope of draft**:
- `.wdskill` package format specification (manifest schema, field schema, prompt schema)
- Permission manifest schema
- Validation rules documentation
- No code implementation

**Rationale**: Without a mature Skill Store ecosystem, broad user base, and community
contribution pipeline, implementing .wdskill import/export provides minimal user value.
The format draft ensures architectural readiness for when the ecosystem is ready.

### Foundation-Hardening Architecture

**Decision**: Improve error handling, backup UX, and observability before v1.0.

**Scope**:
- Global error boundaries in renderer
- Graceful degradation for IPC failures
- Backup/Restore user interface improvements (progress indicators, conflict resolution)
- Local skill usage analytics (track usage counts, completion rates)
- Database migration framework (schema version tracking, migration scripts)
- Onboarding flow review and polish
- Workspace Context quality improvements (better file selection, smarter truncation)

---

## 14. Block-Based AI Output (Implemented — Renderer-Only)

### Status: ✅ Implemented (Phase AI-Chat-Enhanced Sprint 4)

Block-based AI output is implemented as a **renderer-only markdown parsing layer**.
Blocks are parsed deterministically from `message.content` at render time via
`parseMessageBlocks()` in `renderer/components/ai/blocks/messageBlocks.ts`.

### Key Design Decisions
- **No database persistence** — no `block_index` column, no block storage table
- **No IPC changes** — blocks exist entirely in the renderer process
- **Deterministic parsing** — same input always produces same blocks
- **`message.content` remains single source of truth**

### Block Types
- heading, paragraph, code, list, blockquote

### Implemented Files
- `renderer/components/ai/blocks/messageBlocks.ts` — `parseMessageBlocks()`
- `renderer/components/ai/blocks/AIOutputBlock.tsx` — per-block renderer
- `renderer/components/ai/blocks/AIBlockToolbar.tsx` — copy/bookmark/save-to-vault toolbar
- `tests/messageBlocks.test.ts`

### What Was NOT Implemented (by Design)
- Database block storage
- Block-level indexing for search
- Structured block serialization beyond markdown content
- Any main-process block awareness

---

## 15. Knowledge Vault Text Pipeline

### Pipeline Overview

```
File Upload / Paste
  → fileParser.ts (50k char truncation on save)
  → SQLite vault_notes table (full truncated text stored)
  → UI Preview (<PreviewCard>) — displays first 5,000 chars only
  → AI Context Injection — manual references inject ~500-char excerpts
```

### Layer 1: Parser Storage Limit
- `main/services/fileParser.ts` truncates extracted text at **50,000 characters** before DB save
- This is intentional for stability/performance in the current phase
- Stored content is bounded, not infinite-length

### Layer 2: UI Preview Truncation
- Knowledge Vault preview UI only displays the **first 5,000 characters**
- This is presentation-only — the full stored text (up to 50k) is unaffected
- Expand/collapse behavior exists for longer notes

### Layer 3: AI Context Injection
- When a user manually references Vault notes in AI Workspace, each referenced note injects **~500 characters** as an excerpt
- AI currently uses summary-style context injection
- Full-document semantic retrieval does **NOT** exist yet

### Current Architecture Stance
- Manual reference + excerpt injection
- NOT a full semantic memory system
- No vector search, no embedding-based retrieval, no chunking

### Future Direction (记忆与技能飞轮)
- Vault Context Budget — configurable token allocation per vault source
- Deep reference mode — full document injection (within budget limits)
- Smarter excerpt selection — heading-aware or keyword-based excerpt slicing
- Chunked retrieval — split long documents into retrievable chunks
- Semantic vault search — embedding-based similarity search