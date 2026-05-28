# Woden Cleanup Sprint — Remaining Knip Audit

> Generated: 2026-05-29
> Tool: `npx knip`

---

## Remaining Knip Findings

### Category A — False Positive

**File:** `preload/index.ts`
- **Reason:** Electron preload script — wired via `BrowserWindow.webPreferences.preload` in `main/index.ts`. Knip cannot detect runtime Electron config.
- **Delete now?** No
- **Confidence:** High

---

### Category B — Runtime Mainline

**File:** (none of the 14 unused files qualify; runtimers are export-level only)

| Export | File | Reason |
|--------|------|--------|
| `registerControlledRuntimeExecutionHandler` | `main/ipc/runtimeControlledExecutionHandler.ts:209` | Runtime handler registration function; part of controlled runtime lifecycle. Knip cannot see indirect registration calls. |
| `RUNTIME_CHANNELS` | `main/ipc/runtimeHandlers.ts:27` | Runtime IPC channel constants; consumed by runtime engine wiring. |
| `createNewOutputFile` | `main/services/runtimeNewOutputExecutor.ts:104` | Export used by runtime executor pipeline; caller may be dynamic. |
| `fillPromptTemplate` | `main/services/skillExecutor.ts:97` | Runtime prompt template pipeline function. |
| `resetAIContextManager` | `main/services/ai/context.ts:205` | Runtime AI context reset — called indirectly during session lifecycle. |
| `sendToAiWorkspaceWindow` | `main/windows/aiWorkspaceWindow.ts:121` | Window management helper for AI workspace; used via runtime window registration. |

- **Delete now?** No
- **Confidence:** High

---

### Category C — Future Platform Layer

**File:** `main/platform/index.ts`
- **Reason:** Platform abstraction layer with `getAppScanner()` and `getShellExecutor()` dynamic import factories. Designed for Windows/macOS/Linux cross-platform support. Currently Windows-only is active; macOS/Linux stubs are retained for future implementation.
- **Delete now?** No
- **Confidence:** High

**File:** `main/platform/linux/appScanner.ts`
- **Reason:** Linux app scanner stub for Future Platform Layer.
- **Delete now?** No
- **Confidence:** High

**File:** `main/platform/linux/shellExecutor.ts`
- **Reason:** Linux shell executor stub for Future Platform Layer.
- **Delete now?** No
- **Confidence:** High

**File:** `main/platform/macos/appScanner.ts`
- **Reason:** macOS app scanner stub for Future Platform Layer.
- **Delete now?** No
- **Confidence:** High

**File:** `main/platform/macos/shellExecutor.ts`
- **Reason:** macOS shell executor stub for Future Platform Layer.
- **Delete now?** No
- **Confidence:** High

**File:** `main/platform/windows/appScanner.ts`
- **Reason:** Windows app scanner — dynamically imported via `platform/index.ts`. Knip cannot resolve dynamic `import()` calls when the re-exporting parent is itself unreachable.
- **Delete now?** No
- **Confidence:** High

**File:** `main/platform/windows/shellExecutor.ts`
- **Reason:** Windows shell executor — same dynamic-import issue as `windows/appScanner.ts`.
- **Delete now?** No
- **Confidence:** High

---

### Category D — Legacy Runtime

**File:** `renderer/components/skills/computeSkillRuntimeStatus.ts`
- **Reason:** Pure function computing skill runtime status (`ready`/`missing_tools`/`unwired`). Zero imports found across the codebase. Likely built for a future skills dashboard UI that was never fully wired.
- **Delete now?** No (potential future cleanup)
- **Confidence:** Medium

**File:** `renderer/components/skills/CreateSkillWorkspace.tsx`
- **Reason:** Skill creation workspace component. Zero imports. Replaced by newer skill creation flows (`NewSkillWorkspaceV0.tsx` or direct `skillProject:create` IPC).
- **Delete now?** No (potential future cleanup)
- **Confidence:** Medium

---

### Category E — Vault / AI Workspace

**File:** `main/services/vaultIndexer.ts`
- **Reason:** Full-text indexing engine for Knowledge Vault (`createEmptyIndex`, `buildIndex`, `searchIndex`, `retrieveForAI`). Pure utility library — not imported because the Vault search feature is partially implemented.
- **Delete now?** No — requires product decision
- **Confidence:** High

**File:** `renderer/components/ai/workspace/search/searchTypes.ts`
- **Reason:** Type definitions for Vault workspace search. Exported as a types-only file; Knip may not account for type-only consumers.
- **Delete now?** No — requires product decision
- **Confidence:** Medium

**File:** `renderer/components/ai/workspace/VaultReferencePicker.tsx`
- **Reason:** Vault reference picker UI component for AI workspace. Part of Vault integration.
- **Delete now?** No — requires product decision
- **Confidence:** High

**File:** `renderer/components/skills/VaultContextSelector.tsx`
- **Reason:** Vault context selector for Skill execution. Allows injecting vault notes as context. Feature is partially implemented — UI exists but not fully wired into skill execution flow.
- **Delete now?** No — requires product decision
- **Confidence:** High

**Export:** `createVaultNoteFromSkillResult` | `shared/skills/vaultContext.ts:36`
- **Reason:** Vault note creation from skill result. Part of Vault-Skill integration.
- **Delete now?** No — requires product decision
- **Confidence:** High

---

### Category F — Safe Deletion Candidate

**None found.** All 14 unused files satisfy at least one exclusion criterion (platform, preload, runtime, vault, or legacy retention).

---

## Unused Dependencies

### Unused dependencies (1)

| Dependency | Reason | Delete now? |
|-----------|--------|-------------|
| `pptxgenjs` | PPTX export library. May be used for future report generation. | No — verify if `exportWord` / `exportPdf` pipelines have a PPTX path planned. Probably safe, but requires product confirmation. |

### Unused devDependencies (4)

| Dependency | Reason | Delete now? |
|-----------|--------|-------------|
| `electron-icon-builder` | Build-time icon generation for Electron. Used during packaging. | No — build dependency, flagged because Knip only sees source imports. |
| `png-to-ico` | Build-time icon conversion for Windows .ico files. | No — same as above. |
| `rcedit` | Windows resource editor for Electron build. | No — same as above. |
| `sharp` | Image processing for icons/build. | No — same as above. |

**Conclusion:** All 4 devDependencies are build-chain tools used by `electron-icon-builder` / electron-builder. Safe to ignore.

### Unlisted binaries (1)

| Binary | File | Reason |
|--------|------|--------|
| `tsx` | `package.json` (used in scripts) | TypeScript execution runtime — used in npm scripts (e.g., `tsx scripts/...`). Knip flags any binary used in scripts not listed in `package.json#bin`. Safe to ignore. |

---

## Special Analysis

### 1. `main/platform/**`

**What it does:**
Platform abstraction layer for cross-platform support. `main/platform/index.ts` provides:
- `detectPlatform()` / `isWindows()` / `isMacOS()` — platform detection
- `getAppScanner()` — returns platform-appropriate scanner (`WindowsAppScanner`, `MacOSAppScanner`, `LinuxAppScanner`)
- `getShellExecutor()` — returns platform-appropriate executor (`WindowsShellExecutor`, `MacOSShellExecutor`, `LinuxShellExecutor`)
- `getPathResolver()` — platform-specific path utilities

Each OS subdirectory (`windows/`, `macos/`, `linux/`) contains `appScanner.ts` and `shellExecutor.ts` implementations.

**Why Knip flags it:**
- `main/platform/index.ts` is not imported anywhere in the source tree, making its exports and all dynamically-imported children unreachable.
- The `getAppScanner()` and `getShellExecutor()` factories use dynamic `import()` calls which Knip cannot statically trace when the parent is itself unreachable.

**Whether Woden should keep it:**
Yes — **keep**. This is a well-structured cross-platform abstraction layer. Even though only Windows is the current deployment target, the architecture is designed for future macOS/Linux support. Deleting it would require rebuilding platform abstraction when cross-platform support is needed. The macOS/Linux stubs throw descriptive errors so they're harmless placeholders.

---

### 2. `preload/index.ts`

**What it does:**
Electron preload script — the secure bridge between the renderer process and Node.js APIs. It uses `contextBridge.exposeInMainWorld("workspace", workspaceApi)` to expose ~100+ safe IPC methods to the renderer, including:
- Workspace CRUD, Launch, Tools
- AI provider management and streaming
- Skill hub, skill projects, skill execution
- Knowledge Vault operations
- Conversation API, Backup/Restore, Settings
- Controlled Runtime API

**Why Knip flags it:**
Preload scripts are configured via `webPreferences.preload` in the `BrowserWindow` constructor options in `main/index.ts`. This is an Electron runtime configuration string — not a JavaScript import. Knip only tracks `import`/`require()` statements and cannot detect files referenced by string paths in Electron config.

**Whether Woden should keep it:**
Yes — **absolutely keep**. This is the most critical false positive in the entire audit. The preload script is the sole method by which the renderer process communicates with the main process. Without it, the entire application UI (workspace, AI, skills, vault, settings) would cease to function. **Deleting this would break the entire renderer.**

---

### 3. `main/services/vaultIndexer.ts`

**What it does:**
Pure in-memory full-text search index for Knowledge Vault items. Provides:
- `buildIndex()` / `indexItem()` — builds and updates an inverted index from `VaultItem[]`
- `searchIndex()` — keyword search with relevance scoring and excerpts
- `retrieveForAI()` — top-N retrieval for AI context injection
- Chinese + English tokenization support

**Why Knip flags it:**
By pure exports + imports analysis, no file currently imports from `main/services/vaultIndexer.ts`. This is because the Vault search feature is partially implemented — the indexer was built but the integration point (likely in `main/ipc.ts` or a vault handler) that calls `buildIndex()`/`searchIndex()` has not been wired up yet.

**Whether Woden should keep it:**
Yes — **keep**. The Vault feature is under active development. This is a well-tested, self-contained full-text search engine with no external dependencies. It would be needed as soon as Vault search is enabled. Deleting it would mean rebuilding a non-trivial search implementation later.

---

### 4. `VaultReferencePicker.tsx`

**What it does:**
React component allowing users to search and select Knowledge Vault notes as context references within the AI Workspace. Shows a searchable list of vault notes with selection checkboxes.

**Why Knip flags it:**
Zero imports found — the component exists but is not mounted in any renderer route or parent component.

**Whether Woden should keep it:**
Yes — **keep**. This is a planned UI component for the Vault integration feature. It hooks into `window.workspace.vaultList()` and `window.workspace.vaultSearch()` which are already implemented in preload. The component just needs to be mounted in the AI Workspace UI when the Vault integration milestone is completed.

---

### 5. `VaultContextSelector.tsx`

**What it does:**
React component allowing users to select Vault notes as context injection for Skill execution. Displays a collapsible panel with vault items, allows multi-select, and provides visual feedback on selected items.

**Why Knip flags it:**
Zero imports — not mounted in any skill-related form or execution UI.

**Whether Woden should keep it:**
Yes — **keep**. This is a deliberate product feature: "Vault as Skill Context". The component is complete and functional; it just needs to be integrated into the skill execution form. This is a product decision about when to ship the Vault-Skill integration.

---

### 6. `runtimeControlledExecutionHandler.ts` (export: `registerControlledRuntimeExecutionHandler`)

**What it does:**
Legacy controlled runtime execution handler. Registers IPC handlers for the old `runtime:executeControlledRuntime` channel. Contains:
- `registerControlledRuntimeExecutionHandler(handlerFn)` — registers the legacy runtime flow
- Related runtime execution orchestration

The preload exposes `executeControlledRuntime` via IPC to `runtime:executeControlledRuntime`, which is handled by the NEW runtime pipeline, not this legacy handler.

**Why Knip flags it:**
The export `registerControlledRuntimeExecutionHandler` is never imported by any file. This makes sense: it was the old registration function that has been superseded by the runtime engine pipeline in `main/runtime/`.

**Whether Woden should keep it:**
Yes — **keep for now** (Legacy Runtime category). This is correctly classified as "Potential future cleanup." It's legacy code that is no longer wired, but deleting it could break any remaining references. It should be cleaned up in a dedicated "remove legacy runtime" batch, not during a general cleanup.

---

## Summary Metrics

| Metric | Count |
|--------|-------|
| 1. Remaining unused file count | **14** |
| 2. Remaining unused dependency count | **1** (`pptxgenjs`) |
| 3. Remaining unused devDependency count | **4** (all build-chain — ignore) |
| 4. Remaining unused export count | **66** functions + **87** types = **153** total |
| 5. Safe deletion candidate count | **0** |
| 6. Estimated cleanup steps remaining | **4** |

---

## Recommended Next Cleanup Batch

### Batch: "Zombie UI Components" (estimate: 1-2 hrs)

These are renderer components that are unused and have no clear integration path. They are safe to remove without affecting any feature:

| File | Category | Action |
|------|----------|--------|
| `renderer/components/skills/computeSkillRuntimeStatus.ts` | D — Legacy Runtime | ✅ Safe to delete (0 imports, no route mount, no test) |
| `renderer/components/skills/CreateSkillWorkspace.tsx` | D — Legacy Runtime | ⚠️ Verify not referenced by any route; safe to delete |

These two files are the only candidates that could potentially move to Category F once confirmed unreferenced.

### Batch: "Build Dependencies Cleanup" (estimate: 15 min)

- Add `pptxgenjs` to an `ignoredDependencies` list in `package.json` or create an `knip.ts` config if it's truly unused
- Add `tsx` to ignored binaries (or use `npx tsx` consistently)

### Batch: "Legacy Runtime Unwiring" (estimate: 2-4 hrs, requires design review)

- `runtimeControlledExecutionHandler.ts` and its exports
- `runtimeReadOnlyExecutor.ts` and its exports
- `runtimeNewOutputExecutor.ts` and its exports
- `shared/controlledRuntimeExecution.ts`

This batch requires understanding the migration path from legacy → new runtime.

### Batch: "Export Cleanup — Unused Types" (estimate: 3-5 hrs, high risk)

The 87 unused exported types should NOT be cleaned up without understanding each one's domain. Many are contract types that are consumed indirectly (e.g., via `electron-api.d.ts` declarations, JSON serialization, or external consumers). This batch requires per-type analysis and should be deferred.

---

**Bottom line:** 0 safe deletion candidates, 2 potential candidates after verification, 0 build dependencies to remove, and **no files should be deleted at this time**.