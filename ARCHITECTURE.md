# Gizmo — Architecture Boundary Document

> **Version**: 1.3 (2026-05-20)
> **Status**: Living document — update when directory structure or boundary rules change.

---

## 1. Directory Boundaries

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

### Example: Skill Hub (Phase Skill-0)

```
shared/skills/types.ts                  — SkillDefinition, SkillProject types
database/skillRepository.ts             — SQLite CRUD for skills and projects
main/ipc/skillHandlers.ts               — skill:list, skill:get, skill:getEntryPath
renderer/SkillsPage.tsx                 — Skill Hub page with left/right panels
renderer/components/skills/SkillCard.tsx    — Skill card list item
renderer/components/skills/SkillViewer.tsx  — iframe-based skill viewer
renderer/assets/pm_thinking.html            — Built-in Product Thinking tool
tests/skillRepository.test.ts          — 6 tests
tests/SkillsPage.test.tsx              — 4 tests
```

---

## 6. File Size Guidelines

| File Type | Preferred Limit | Action When Exceeded |
|-----------|----------------|----------------------|
| UI component (`.tsx`) | ≤ 400 lines | Extract sub-components |
| Service (`.ts` in `main/services/`) | ≤ 300 lines | Split into multiple services |
| IPC file (`main/ipc*.ts`) | ≤ 500 lines | Split into `main/ipc/*Handlers.ts` |
| Repository (`.ts` in `database/`) | ≤ 400 lines | Split by entity |
| Pure function module (`shared/*.ts`) | ≤ 300 lines | Split by concern |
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

## 8. Current Architecture Audit (2026-05-20)

### Files Within Guidelines

- ✅ `main/ipc.ts` — ~50 lines (orchestration only, handlers extracted)
- ✅ `main/ipc/skillHandlers.ts` — ~30 lines (Phase Skill-0: skill IPC channels)
- ✅ `shared/ai/contextBuilder.ts` — ~150 lines
- ✅ `shared/ai/costCalculator.ts` — ~80 lines (Phase 2-D-2: token/cost pure functions)
- ✅ `shared/ai/modelPricing.ts` — ~40 lines (Phase 2-D-2: pricing defaults)
- ✅ `shared/ai/modelCatalog.ts` — ~40 lines (Phase 2-D-3: model definitions and normalization)
- ✅ `shared/ai/conversationFormatter.ts` — ~100 lines (Phase 2-D-4: conversation export formatters)
- ✅ `shared/skills/types.ts` — ~30 lines (Phase Skill-0: skill type definitions)
- ✅ `database/skillRepository.ts` — ~90 lines (Phase Skill-0: skill database CRUD)
- ✅ `renderer/App.tsx` — ~340 lines (Phase 2-D-5: onboarding overlay + Phase 3-B: update banner + Phase Skill-0: skills nav)
- ✅ `renderer/SkillsPage.tsx` — ~70 lines (Phase Skill-0: skill hub page)
- ✅ `renderer/components/skills/SkillCard.tsx` — ~50 lines (Phase Skill-0: skill card)
- ✅ `renderer/components/skills/SkillViewer.tsx` — ~40 lines (Phase Skill-0: iframe viewer)
- ✅ `renderer/KnowledgeVaultPage.tsx` — ~190 lines (split from ~580)
- ✅ `renderer/AIWorkspaceWindow.tsx` — ~480 lines (streaming + conversation sidebar + usage display + export button)
- ✅ `renderer/components/WorkspaceCard.tsx` — ~200 lines
- ✅ `renderer/components/onboarding/FirstRunOnboarding.tsx` — ~200 lines (Phase 2-D-5: 4-step onboarding overlay)
- ✅ `database/vaultRepository.ts` — ~260 lines
- ✅ `database/workspaceRepository.ts` — ~200 lines
- ✅ `database/aiConversationRepository.ts` — ~350 lines (Phase 2-D-1 + Phase 2-D-2: token/cost columns + aggregation)
- ✅ `main/services/conversationExporter.ts` — ~60 lines (Phase 2-D-4: export service)
- ✅ `main/services/firstRunDetector.ts` — ~60 lines (Phase 2-D-5: onboarding detection)
- ✅ `main/ipc/aiHandlers.ts` — ~170 lines
- ✅ `main/ipc/vaultHandlers.ts` — ~80 lines
- ✅ `main/ipc/aiWorkspaceHandlers.ts` — ~50 lines
- ✅ `main/ipc/aiConversationHandlers.ts` — ~130 lines (13 thin IPC channels, including export)
- ✅ `main/ipc/onboardingHandlers.ts` — ~50 lines (Phase 2-D-5: onboarding IPC channels)
- ✅ `main/services/updateChecker.ts` — ~80 lines (Phase 3-B: GitHub release version check)
- ✅ `main/ipc/updateHandlers.ts` — ~30 lines (Phase 3-B: update check IPC channels)

### Files That Exceed Guidelines

None currently exceed limits.

### Boundary Violations Found

None — all files respect the dependency direction rules.

### Phase Skill-0: Skill Hub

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

### Phase 3-B: Update Notification

Added update checker infrastructure:
- `main/services/updateChecker.ts` — `checkForUpdates()` fetches latest GitHub release, `compareVersions()` for semver comparison with `v` prefix support. Pure service, no IPC, no Electron imports.
- `main/ipc/updateHandlers.ts` — `update:check` and `update:openDownloadPage` thin IPC handlers.
- `shared/types.ts` — `UpdateInfo`, `UpdateApi` interfaces, `updates` property on `WorkspaceApi`.
- `preload/index.ts` — `window.workspace.updates.checkForUpdates()` and `.openDownloadPage(url)` exposed.
- `main/index.ts` — `registerUpdateHandlers(app.getVersion())` called in `app.whenReady()`.
- `renderer/App.tsx` — Update banner "发现新版本 vX.X.X [立即下载]" on mount, dismissible.
- `tests/updateChecker.test.ts` — 11 tests covering happy path, up-to-date, errors, version comparison, timeout.

### Completed Refactors (Phase 2-D-0.5 / Phase 2-D-1)

1. ✅ **`main/ipc.ts` → split into handlers**: Now ~40 lines orchestrating registration only. Handlers extracted:
   - `main/ipc/aiHandlers.ts` — AI send/ask/stream handlers
   - `main/ipc/vaultHandlers.ts` — Vault CRUD and search handlers
   - `main/ipc/aiWorkspaceHandlers.ts` — AI workspace window handlers
   - `main/ipc/aiConversationHandlers.ts` — 10 thin IPC channels for conversation persistence (Phase 2-D-1)

2. ✅ **`renderer/KnowledgeVaultPage.tsx` → split**: Reduced from ~580 to ~190 lines. Sub-components extracted to `renderer/components/vault/`.

3. ✅ **`database/aiConversationRepository.ts` — added**: New repository with conversation + message tables, workspace scoping, and last-active tracking. All SQL contained within repository boundary.

4. ✅ **`renderer/AIWorkspaceWindow.tsx` — conversation sidebar**: Added left conversation sidebar, "新建对话" button, rename/delete support, last-active restore, and auto-title generation (first 40 chars of first user message).

### Future Refactors

1. **`renderer/App.tsx` → split when exceeding 400 lines**: Extract sidebar navigation and workspace list into separate components.

2. **Consolidate file reading utilities**: `main/ipc.ts` contains inline file-reading logic (`readFileForAiContext`, `readOfficeZipText`, `readPdfText`). These could be extracted to `main/services/fileReaderService.ts` to keep IPC thin.

---

## 9. Key Architectural Patterns

### Repository Pattern

All database access uses the repository pattern:
```ts
class SkillRepository {
  init(): Promise<void>
  list(): Promise<SkillDefinition[]>
  get(id: string): Promise<SkillDefinition | null>
  createProject(data: Partial<SkillProject>): Promise<SkillProject>
  listProjects(skillId: string): Promise<SkillProject[]>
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
The following must be in .gitignore before first push:
- `node_modules/`
- `release/`
- `dist/`
- `dist-electron/`
- `release-native-icon/`
- `build/`
- `*.exe`
- `*.asar`

If large files were already committed, use:
```
git filter-branch --force --index-filter \
  "git rm -r --cached --ignore-unmatch release/ node_modules/ dist/ dist-electron/ release-native-icon/" \
  --prune-empty --tag-name-filter cat -- --all
```

Then force push:
```
git push origin --force --all
git push origin --force --tags
```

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

---

## 11. Skill Hub Architecture Principles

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

### 目录结构

```
shared/skills/types.ts                      — SkillDefinition, SkillProject types
database/skillRepository.ts                 — SQLite CRUD for skills and projects
main/ipc/skillHandlers.ts                   — Thin IPC handlers
renderer/SkillsPage.tsx                     — Skill Hub page
renderer/components/skills/SkillCard.tsx    — Skill card component
renderer/components/skills/SkillViewer.tsx  — iframe-based skill viewer
renderer/assets/pm_thinking.html            — Built-in Product Thinking tool
```

### 核心类型

```ts
interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  kind: "built-in" | "imported" | "ai-generated";
  icon: string;
  entryFile?: string;
}

interface SkillProject {
  id: string;
  skillId: string;
  name: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
```

### 安全边界
- renderer 不执行导入 Skill 中的任意代码
- imported Skill 只能声明表单、字段、Prompt 模板和动作
- 所有 AI 调用必须走 AIClient
- 所有持久化必须走 repository
- 所有系统能力必须走 IPC
