# Woden Cleanup Sprint — Deletion Candidate Inventory

> Step 0: Create a deletion candidate inventory based on current code usage.
> **Do NOT delete anything yet. This is an inventory-only document.**

Created: 2026-05-29
Based on: repository analysis, current runtime architecture, legacy path traces

---

## 1. Cleanup Goal

The goal is to reduce duplicate runtime paths, remove unused prototype surfaces, and keep only the **Skill Import → Runtime Gate → Controlled Runtime → Execution Summary** mainline.

The current mainline is:

```
window.workspace.executeControlledRuntime
→ runtime:executeControlledRuntime
→ main/ipc/runtimeHandlers.ts
→ main/runtime/runtimePlanBuilder.ts
→ main/runtime/runtimeEngine.ts
→ main/runtime/registry/runtimeExecutorRegistry.ts
→ main/runtime/executors/*
```

Everything that falls outside this mainline, is not part of Electron bootstrap/preload, is not part of the visible Skill UI flow, and has no remaining test references is a candidate for deletion.

---

## 2. Do Not Delete Yet

The following modules must be kept even if they appear unused or dead. Each has a reason to remain until a specific dependency is migrated or removed.

| File / Pattern | Reason to Keep |
|---|---|
| `preload/index.ts` | Electron preload bootstrap; required for IPC contextBridge. Contains legacy `executeScript` API that must be kept until renderer no longer references it. |
| `main/ipc/skillExecutionHandlers.ts` | Registers IPC handlers for `skill:execute`, `skill:listHubSkills`, `skill:listBuiltinSkills`, `skill:checkRuntime`, `skill:checkPythonDeps`, `skill:checkScriptDryRun`, `skill:precheckEnvironment`. The builtin skill execution and hub listing are still in use. The legacy execute-script handlers are disabled but the file can't be deleted piecemeal. |
| `renderer/components/skills/ScriptPreview.tsx` | Renders script output in the old preview UI. Must be kept until new ExecutionSummaryPanel fully replaces the legacy preview path. |
| `renderer/components/skills/SkillResultRenderer.tsx` | Renders skill execution results in the legacy UI. Must be kept until renderer no longer imports it. |
| `shared/types.ts` | Contains shared type declarations including `ScriptLanguage`, `ScriptPreflightResult`, `ScriptDryRunResult`, `ScriptResult`, and legacy `executeScript` declarations. Some are still referenced by tests and renderer UI. |
| `main/runtime/**` | **Active runtime mainline.** All files under this path are part of the current controlled runtime architecture. Do not touch. |
| `renderer/components/skills/SkillPatternRenderer.tsx` | Part of the visible Skill UI. Renders runtime pattern information in the skill execution flow. |
| `renderer/components/skills/ExecutionSummaryPanel.tsx` | Part of the visible Skill UI. Shows the execution summary after controlled runtime completes. |

---

## 3. High-Confidence Deletion Candidates

These files appear unused and are not part of any active mainline, Electron bootstrap, Skill UI, or test suite.

### 3.1 Icon Diagnostic Scripts

#### `scripts/diagnose-icon.cjs`

- **Why removable**: Old diagnostic script for Electron icon generation. Was used during initial build pipeline setup. Not referenced in `package.json` scripts.
- **Verification required**: Confirm no build pipeline docs reference it, no one uses it manually. Check `git log` for last meaningful modification.

#### `scripts/generate-icon.cjs`

- **Why removable**: Old icon generation script (uses `electron-icon-builder`). The current build pipeline may handle icons differently. Not referenced in `package.json` scripts except indirectly through build chain.
- **Verification required**: Check if current `electron-builder` config uses `build/icon.ico` directly without this script. If the icon workflow was replaced, this is safe to delete.

### 3.2 Development Simulation Script

#### `scripts/devSkillCreationSimulation.ts`

- **Why removable**: Development-only simulation script for testing skill creation flow. Referenced in `package.json` as `dev:skill-creation-sim` script. Not part of any build or test pipeline.
- **Verification required**: Confirm no developer workflow depends on `npm run dev:skill-creation-sim`. Can be archived rather than deleted.

### 3.3 Runtime Smoke Test Script

#### `scripts/runtime-result-smoke.cjs`

- **Why removable**: Ad-hoc smoke test for runtime result structure. Not referenced in any test suite, CI pipeline, or package.json scripts.
- **Verification required**: Confirm the information it tests is covered by a proper test under `tests/`.

### 3.4 Build Cache Preparation Script

#### `scripts/prepare-electron-builder-win-cache.cjs`

- **Why removable**: Prepares native build cache for `electron-builder`. Referenced in `package.json` build scripts (`build:win`, `package:win`, `package:win:installer`). However, the caching logic may be obsolete if `electron-builder` handles it natively now.
- **Verification required**: Check if `electron-builder` still requires this cache preparation step for the current version. If the build pipeline works without it, this can be removed from the scripts and the package.json references.

### 3.5 Inline Builtin Skill Definitions (in `shared/skills/builtins/index.ts`)

The file `shared/skills/builtins/index.ts` contains **four inline skill definitions** (`script_test`, `text_file_merge`, `markdown_to_word`, `pdf_batch_rename`) defined directly in the array alongside the module-based imports (`pmThinkingHub`, `promptWorkflowBuilder`, `environmentCheck`). These inline definitions represent the old approach.

- **Why removable**: The module-based pattern (`import` from dedicated files) is the preferred approach. These inline definitions pollute the index file and complicate maintenance.
- **Verification required**: 
  1. Confirm these skill IDs are not referenced in any test.
  2. Check `tests/builtinSkills.test.ts` for test coverage of these specific IDs.
  3. If no tests or UI references depend on these inline skills, extract them or delete them.

### 3.6 Context Pack Helper Scripts

#### `create_context_pack.cjs`, `create_context_pack.js`, `create_context_pack.ps1`

- **Why removable**: Context pack creation scripts used during early development for bundling context files. Not imported or referenced by any source code. The generated `.tar.gz` context pack files in the root directory (`Woden_Runtime_UI_Continuation_Context_Pack.tar.gz`, `Woden_Runtime_UI_Continuation_Context_Pack.zip.tar.gz`) also suggest manual/adhoc usage.
- **Verification required**: Confirm no CI or documentation workflow calls these scripts.

### 3.7 Fix/Root Scripts

#### `_fix_dup.ps1`, `_fix_types.ps1`, `_run_test.cmd`, `report_stats.ps1`

- **Why removable**: Ad-hoc utility scripts in the root directory. The leading underscore naming convention suggests one-off or manual-use scripts. Not referenced in any source code or build pipeline.
- **Verification required**: Quick scan to confirm they don't contain any logic that should be migrated to the proper tooling pipeline.

### 3.8 Status/Doc Files in Root

#### `WODEN_CURRENT_STATUS.md`, `Woden_Runtime_Status.md`, `Woden_Runtime_UI_Continuation_Context_Pack.*`, `CONTEXT_README.txt`, `task_progress.md`, `task-progress.md`

- **Why removable**: Status tracking and progress documents kept at root level. They are not referenced by any source code.
- **Verification required**: Check if any CI process or documentation references these files. If not, they can be archived.

---

## 4. Medium-Confidence Candidates

These files may be removable only after confirming UI routes/imports.

### 4.1 Skill Package Validator

#### `shared/skillPackageValidator.ts`

- **Dependency risk**: Exports types and validation functions for Skill JSON packages. May be referenced by the import pipeline or registration flow.
- **Verification required**: Search for `skillPackageValidator` imports across the codebase. If not imported by `shared/skills/*`, `main/ipc/*`, or tests, it can be removed.

### 4.2 Legacy Skill Type Files

#### `shared/skillClarification.ts`, `shared/skillClarificationResolver.ts`, `shared/skillCreationConversation.ts`, `shared/skillCreationParser.ts`, `shared/skillCreationPrompt.ts`, `shared/skillCreationSimulation.ts`, `shared/skillCreationState.ts`, `shared/skillDraft.ts`, `shared/skillDraftReview.ts`, `shared/skillDraftReviewFlow.ts`, `shared/skillDraftRuntimeMapping.ts`, `shared/skillDraftRuntimePreparation.ts`, `shared/skillDraftToSafeTaskSpec.ts`, `shared/skillIntentNormalizer.ts`, `shared/skillRiskClassifier.ts`, `shared/skillRuntimePattern.ts`, `shared/skillCapabilityClassifier.ts`

- **Dependency risk**: These files form the "Skill Draft" and "Skill Creation" pipeline — an older approach to defining skills. They may still be referenced by `shared/skills/*` or `main/services/*`.
- **Verification required**: 
  1. Search for imports from these files across `main/`, `shared/`, `renderer/`.
  2. Check test files (`tests/`) for references.
  3. If nothing outside this group imports them, they are safe to archive.

### 4.3 Legacy Runtime Placeholder Files

#### `shared/runtimeBoundaries.ts`, `shared/runtimeConfirmation.ts`, `shared/runtimeEnvironmentPrecheck.ts`, `shared/runtimeEnvironmentValidation.ts`, `shared/runtimeExecutionCandidate.ts`, `shared/runtimeGate.ts`, `shared/runtimeGateReviewStatus.ts`, `shared/runtimeMapper.ts`, `shared/runtimeMapperDefaults.ts`, `shared/runtimePlan.ts`, `shared/runtimePlanConsumption.ts`, `shared/runtimePreviewPayload.ts`, `shared/runtimeRequestDraft.ts`, `shared/runtimeRequirementReview.ts`, `shared/runtimeSafetyIntake.ts`, `shared/runtimeWorkspaceInputPreview.ts`, `shared/runtimeWorkspacePreview.ts`, `shared/scriptAutoRepairEligibility.ts`, `shared/scriptErrorClassifier.ts`, `shared/scriptRepairPrompt.ts`, `shared/scriptRepairRequest.ts`

- **Dependency risk**: These files define protocol types and helper functions for various runtime pipeline stages. Some may be referenced by the new runtime pipeline (`main/runtime/*`), preload, or renderer.
- **Verification required**: 
  1. Use regex search for import references across the entire codebase.
  2. Cross-reference with the actual runtime pipeline — if a runtime stage type is not used by `runtimePlanBuilder.ts`, `runtimeEngine.ts`, or `runtimeExecutorRegistry.ts`, it is likely dead.
  3. Check test files for usage.

### 4.4 Context Pack Generation Scripts

#### Root-level `create_context_pack.*` files (also listed in 3.6 above)

- Already covered in High-Confidence, but worth noting the `.ps1`, `.cjs`, and `.js` variants may have different consumers.

### 4.5 Old Backup Types

#### `shared/backupTypes.ts`

- **Dependency risk**: Types for workspace backup/restore. May still be used by `main/services/*` or the backup test suite.
- **Verification required**: Search for `backupTypes` imports. Check if backup functionality is still active or deprecated.

### 4.6 Old Classification Rules

#### `shared/classificationRulesV0.ts`

- **Dependency risk**: Version 0 classification rules for skill categorization. May be referenced by the skill import pipeline.
- **Verification required**: Search for `classificationRulesV0` imports across the codebase.

### 4.7 Unused UI Components

The following components may be unused if the UI was consolidated:

#### `renderer/components/ui/card.tsx`

- **Dependency risk**: General Card UI component. May or may not be used. Check imports.
- **Verification required**: Search for `../ui/card` or `./card` imports across `renderer/`.

### 4.8 Workspace Form Files

#### `renderer/workspaceForm.ts`

- **Dependency risk**: Contains workspace form logic/types. May be imported by `renderer/WorkspaceFormPage.tsx`.
- **Verification required**: Check if `workspaceForm.ts` is imported anywhere or if its types were inlined into the page component.

---

## 5. Legacy Runtime Candidates

| File | Status | Notes |
|---|---|---|
| `main/ipc/runtimeControlledExecutionHandler.ts` | **Legacy**. Not registered in the active runtime path. `registerControlledRuntimeExecutionHandler()` is **intentionally commented out** in `main/ipc.ts` with comment: "Legacy controlled runtime IPC is intentionally not registered. New runtime execution must go through `runtime:executeControlledRuntime`." | The file still exists and is importable, but is never wired up. Do not delete until `main/services/runtimeReadOnlyExecutor.ts` and `main/services/runtimeNewOutputExecutor.ts` (which it calls) are also verified unused. |
| `main/services/runtimeReadOnlyExecutor.ts` | **Legacy**. Only called by `runtimeControlledExecutionHandler.ts`. Not part of the new runtime mainline. | Do not delete until the new runtime executors cover all read-only functionality. |
| `main/services/runtimeNewOutputExecutor.ts` | **Legacy**. Only called by `runtimeControlledExecutionHandler.ts`. Not part of the new runtime mainline. | Do not delete until the new runtime executors cover output creation. |
| `shared/controlledRuntimeExecution.ts` | **Legacy protocol types + helpers**. Used by the legacy handler AND potentially referenced by tests. | Do not delete until tests and UI no longer reference this contract. |

**Verification needed before deletion:**
1. Confirm no renderer code imports from `shared/controlledRuntimeExecution.ts`
2. Confirm no test file references `controlledRuntimeExecution`
3. Confirm new runtime mainline (`main/runtime/executors/*`) covers read-only and new-output use cases
4. Search for `runtimeControlledExecutionHandler` imports across the codebase

---

## 6. Legacy Script Execution Candidates

| File | Status | Notes |
|---|---|---|
| `main/ipc/skillExecutionHandlers.ts` | **Active but partly disabled**. Registers IPC handlers that are still in use (`skill:execute`, `skill:listHubSkills`, `skill:listBuiltinSkills`, `skill:checkRuntime`, `skill:checkPythonDeps`). The `skill:executeScript` channel returns a disabled message. | Dangerous legacy path. Cannot delete until the remaining active IPC channels are migrated to a new handler file and all renderer references are updated. |
| Legacy `executeScript` preload API in `preload/index.ts` | **Legacy**. Exposes `window.workspace.executeScript` via contextBridge. | Cannot delete until renderer no longer calls `window.workspace.executeScript`. |
| Legacy `executeScript` shared type in `shared/types.ts` | **Legacy**. Declares `ScriptLanguage`, `ScriptPreflightResult`, `ScriptResult`, etc. | Cannot delete until renderer no longer references these types. |
| `renderer/components/skills/ScriptPreview.tsx` | **Dangerous legacy path**. Disabled where possible. | Cannot delete until renderer references are removed. |
| `renderer/components/skills/SkillResultRenderer.tsx` | **Dangerous legacy path**. Disabled where possible. | Cannot delete until renderer references are removed. |

**Verification needed:**
1. Search for `executeScript` across `renderer/` to find all remaining references
2. Search for imports of `ScriptPreview` and `SkillResultRenderer` across `renderer/`
3. Search for `skill:executeScript` IPC call in renderer

---

## 7. Dependency Cleanup Candidates

Dependencies reported by Knip as unused (or suspected unused based on architecture analysis):

| Dependency | Type | Likely Purpose | Remove Now or Keep? |
|---|---|---|---|
| `pptxgenjs` | runtime | PowerPoint file generation — used by `shared/markdownToWordTypes.ts`? Or was it for a different feature. Likely unused prototype dependency. | **Keep until checked.** Verify if any code imports `pptxgenjs`. If not, remove. |
| `electron-icon-builder` | devDependency | Icon generation for Electron app packaging. Used by the old `scripts/generate-icon.cjs`. Current build may use `build/icon.ico` directly. | **Keep until packaging workflow is verified.** If `electron-builder` uses the pre-built icon and the generate script isn't needed, remove. |
| `png-to-ico` | devDependency | PNG to ICO conversion for Windows icon. Used by the icon generation pipeline. | **Keep until packaging workflow is verified.** Same as `electron-icon-builder`. |
| `rcedit` | devDependency | Windows executable metadata editor (version info, icon). Used by `electron-builder` during packaging. | **Keep until packaging workflow is verified.** May be required by `electron-builder` on Windows. |
| `sharp` | devDependency | High-performance image processing. Likely used by the icon generation pipeline. | **Keep until packaging workflow is verified.** If icon generation doesn't need it (using pre-built icons), remove. |

**Additional potential candidates:**

| Dependency | Type | Notes |
|---|---|---|
| `docx` | runtime | Used by `main/ipc/markdownToWordHandler.ts` and `shared/markdownToWordTypes.ts`. If the markdown-to-word feature is still active, keep. |
| `mammoth` | runtime | Used by `main/services/fileParser.ts` for .docx parsing. If file parsing is active, keep. |
| `pdf-parse` | runtime | Used by `main/services/fileParser.ts` for PDF parsing. If file parsing is active, keep. |
| `xlsx` | runtime | Likely used by `main/services/fileParser.ts` for spreadsheet parsing. If file parsing is active, keep. |
| `sql.js` | runtime | Core database library. Keep. |
| `jszip` | runtime | Used by `main/ipc/chatExportHandlers.ts` and other export features. Keep. |

---

## 8. Recommended Cleanup Order

Execute these steps sequentially. Each step should be followed by `npm run build && npm test` to verify nothing breaks.

### Step 1 — Remove or archive obviously unused helper scripts
- Archive `scripts/diagnose-icon.cjs`, `scripts/runtime-result-smoke.cjs`, `scripts/devSkillCreationSimulation.ts`
- Remove `_fix_dup.ps1`, `_fix_types.ps1`, `_run_test.cmd`, `report_stats.ps1` from root
- Remove `create_context_pack.*` scripts from root
- Archive root status documents: `WODEN_CURRENT_STATUS.md`, `Woden_Runtime_Status.md`, `Woden_Runtime_UI_Continuation_Context_Pack.*`, `CONTEXT_README.txt`, `task_progress.md`, `task-progress.md`
- Remove unused log files: `runtime-dev.err.log`, `runtime-dev.log`, `build-win-native-icon-*.log`

### Step 2 — Remove unused built-in skill definitions (after registry verification)
- Verify that the inline skill definitions in `shared/skills/builtins/index.ts` (`script_test`, `text_file_merge`, `markdown_to_word`, `pdf_batch_rename`) are not referenced by `tests/builtinSkills.test.ts` or any renderer code
- Either extract them to their own files or remove them
- Keep only the proper module-based imports

### Step 3 — Retire dead IPC surfaces
- Remove `skill:validatePackage` if `shared/skillPackageValidator.ts` is unused
- Check for any other IPC channels that have no caller

### Step 4 — Remove old controlled runtime path (after no references remain)
- After confirming no code references `runtimeControlledExecutionHandler`, `runtimeReadOnlyExecutor`, `runtimeNewOutputExecutor`, or `shared/controlledRuntimeExecution.ts`:
  - Delete `main/ipc/runtimeControlledExecutionHandler.ts`
  - Delete `main/services/runtimeReadOnlyExecutor.ts`
  - Delete `main/services/runtimeNewOutputExecutor.ts`
  - Delete `shared/controlledRuntimeExecution.ts`

### Step 5 — Remove renderer placeholder/mocks (after visible flow is consolidated)
- Verify which `shared/runtime*.ts` files are truly unused by the new mainline
- Remove unused runtime type files that are not imported by `main/runtime/*` or `renderer/components/skills/*`

### Step 6 — Remove legacy script preview path (last)
- After all renderer references to `executeScript`, `ScriptPreview`, `SkillResultRenderer` are migrated:
  - Clean up `shared/types.ts` (remove legacy script execution type declarations)
  - Clean up `preload/index.ts` (remove `executeScript` from contextBridge)
  - Remove `renderer/components/skills/ScriptPreview.tsx`
  - Remove `renderer/components/skills/SkillResultRenderer.tsx`
  - Remove or gut `main/ipc/skillExecutionHandlers.ts` (migrate remaining active channels to a new file)

### Step 7 — Clean up unused dependencies
- Remove `pptxgenjs` after confirming no code imports it
- Remove `electron-icon-builder`, `png-to-ico`, `rcedit`, `sharp` after verifying the icon/packaging workflow doesn't need them
- Consider removing `scripts/prepare-electron-builder-win-cache.cjs` and update `package.json` build scripts

---

## 9. Verification Commands

After each cleanup step, run these commands to verify nothing is broken:

```bash
# 1. TypeScript compilation check
npm run build

# 2. Run test suite
npm test

# 3. Knip-style unused export/dependency detection
npx knip

# 4. Madge circular dependency check
npx madge . --circular

# 5. Verify only intended files were changed
git status
```

> **Note:** `npx knip` and `npx madge` may need to be installed first if not already available. They are not in the current `package.json` devDependencies.

---

## Cleanup Progress

### Step 4 — Ordinary UI island cleanup

**Removed:**
- `renderer/components/app/AppNoticeBanner.tsx` — Disconnected app-level notice banner. Knip unused, zero imports from any source or test file, no route mount, no non-orphan test reference. Pure UI island.
- `renderer/components/CrashLogViewer.tsx` — Disconnected crash log viewer component. Knip unused, zero imports across codebase, no route mount, no test imports.
- `renderer/components/skills/CategoryManagementPanel.tsx` — Disconnected skill category management panel. Knip unused, zero imports from any source or test file. Not part of the active SkillsPage/SkillHubDetail UI flow.
- `renderer/components/skills/SkillBulkActionBar.tsx` — Disconnected bulk action bar for skills. Knip unused, zero imports, no route mount, no test reference.
- `renderer/components/ui/woden-action-bar.tsx` — Disconnected UI action bar component. Knip unused, zero imports from any renderer component, no test file reference.
- `renderer/components/WorkspaceContextPanel.tsx` — Disconnected workspace context panel. Knip unused, zero imports in any source file, no test file, no route mount.

**Kept:**
- None in this step — all non-Vault/AI candidates were true orphans.

**Needs later decision:**
- `renderer/components/ai/workspace/VaultReferencePicker.tsx` — AI workspace Vault reference picker. Knip unused currently but related to the planned AI workspace + Vault integration features.
- `renderer/components/ai/workspace/search/searchTypes.ts` — AI workspace search type definitions. Knip unused currently but related to planned AI workspace search feature.
- `renderer/components/skills/VaultContextSelector.tsx` — Skill Vault context selector. Knip unused currently but related to the planned Vault integration.

**Reason:**
All 6 deleted files were confirmed as disconnected ordinary UI island components with:
- Knip unused flag
- Zero imports from any source file (`main/`, `preload/`, `renderer/`, `shared/`)
- Zero imports from any test file
- No route mount in `App.tsx` or any page component
- No non-orphan test dependency conflict
- Not part of the active Skill Import, Runtime Gate, Execution Summary, or visible Skill UI flow

The 3 kept files are all Vault/AI workspace related — planned features that should be revisited once those integrations are activated.

**Verification:**
- Build: `npm run build` — passed.
- Knip unused file count: 20 → 14 (6 fewer).
- No `main/`, `preload/`, or `shared/` runtime core files were modified.
- No `package.json` modifications.

### Step 3 — Runtime mock / placeholder cleanup

**Removed:**
- `renderer/components/skills/runtimeRequirementReviewMock.ts` — Orphaned renderer-only mock file. Exported 5 factory functions (`createSatisfiedRequirementReview`, `createMissingDependencyReview`, `createWarningRequirementReview`, `createBlockedRequirementReview`, `createUnknownRequirementReview`) but had zero imports from any source file, test file, or UI route mount. Knip unused report matched.

**Kept:**
- `renderer/components/skills/runtimePreviewPayloadMock.ts` — Still imported by `SkillPatternRenderer.tsx` (line 47: `import { createPreviewPayloadFromSkill }`). Active dependency for runtime preview rendering.
- `renderer/components/skills/runtimeEnvironmentValidationMock.ts` — Still imported by `SkillPatternRenderer.tsx` (line 46: `import { readyValidation, warningValidation }`). Active dependency for environment validation UI.
- `renderer/components/skills/RuntimeRequestPlaceholderCard.tsx` — Imported and rendered in `SkillPatternRenderer.tsx` (line 57, used at line 514). Active UI component.
- `renderer/components/skills/RuntimeRequestDraftPanel.tsx` — Imported and rendered in `SkillPatternRenderer.tsx` (line 48, used at lines 644, 810). Active UI component.
- `renderer/components/skills/RuntimeExecutionCandidatePanel.tsx` — Imported and rendered in `SkillPatternRenderer.tsx` (line 50, used at lines 654, 820). Active UI component.
- `renderer/components/skills/RuntimeGatePanel.tsx` — Imported and rendered in `SkillPatternRenderer.tsx` (line 52, used at lines 664, 830). Active UI component.
- `renderer/components/skills/ControlledRuntimeHandoff.tsx` — Imported and rendered in `SkillPatternRenderer.tsx` (line 54, used at lines 677, 843). Active UI component.

**Needs later migration:**
- None for this step.

**Reason:**
- `runtimeRequirementReviewMock.ts` was the only file among the 9 candidates with zero source imports, zero test imports, and zero route mounts. All 8 other candidate files are actively imported by `SkillPatternRenderer.tsx` and used in the UI. Deletion of `runtimeRequirementReviewMock.ts` is safe: its mock data was unused by `RequirementReviewPanel.tsx`, `SkillPatternRenderer.tsx`, or any test, and the real runtime pipeline uses actual `RuntimeRequirementReview` objects from `shared/runtimeRequirementReview.ts`. No `main/runtime`, `main/ipc`, `preload`, `shared/runtime*`, `SkillPatternRenderer`, `ExecutionSummaryPanel`, or `RuntimeGateReviewPanel` files were modified.

### Step 1 — Low-risk helper scripts

**Removed:**
- `create_context_pack.js` — No source/script/doc references. Early dev context-pack helper.
- `scripts/diagnose-icon.cjs` — No source/script/doc references. Old Electron icon diagnostic script.
- `scripts/generate-icon.cjs` — No source/script/doc references. Old icon generation script.
- `scripts/runtime-result-smoke.cjs` — No source/script/doc references. Ad-hoc runtime smoke test.

**Kept:**
- `create_context_pack.cmd` — Not in scope for this step (`.cmd` variant was not a target).
- `create_context_pack.ps1` — Not in scope for this step (`.ps1` variant was not a target).
- `scripts/devSkillCreationSimulation.ts` — Referenced by `package.json` script `dev:skill-creation-sim`. Keep.
- `scripts/prepare-electron-builder-win-cache.cjs` — Referenced by `package.json` build scripts. Keep.
- `_fix_dup.ps1`, `_fix_types.ps1`, `_run_test.cmd`, `report_stats.ps1` — Not in scope for Step 1.
- Root status/docs files — Not in scope for Step 1.
- All runtime, renderer, shared, preload, test, Skill import, ScriptPreview, SkillResultRenderer files — Not in scope per task rules.

**Verification:**
- Source references scanned across all file types — zero matches for any deleted file.
- package.json scripts checked — no references to deleted files.
- docs/README scanned — no references.
- package.json **not modified** — no script entries referenced any deleted file.

### Step 2 — SkillDraft / NewSkill prototype cleanup

**Removed:**
- `renderer/components/new-skill/classificationRulesV0.ts` — Prototype classification rules, not used by current mainline.
- `renderer/components/new-skill/CreateSkillWorkspace.tsx` — Prototype workspace component, unused.
- `renderer/components/new-skill/NewSkillWorkspaceV0.tsx` — Prototype workspace component, unused.
- `renderer/components/skillDraft/index.ts` — Barrel export for skillDraft components, unused by current UI.
- `renderer/components/skillDraft/SkillDraftCard.tsx` — Prototype component, unused.
- `renderer/components/skillDraft/SkillDraftFlowBadge.tsx` — Prototype component, unused.
- `renderer/components/skillDraft/SkillDraftFlowTimeline.tsx` — Prototype component, unused.
- `renderer/components/skillDraft/SkillDraftIssueList.tsx` — Prototype component, unused.
- `renderer/components/skillDraft/SkillDraftReviewPanel.tsx` — Prototype component, unused.
- `renderer/components/skillDraft/SkillDraftSummaryBadge.tsx` — Prototype component, unused.
- `renderer/utils/skillDraftStore.ts` — Prototype store, unused.
- `tests/SkillDraftRendererComponents.test.tsx` — Tests for prototype skillDraft components (orphaned).
- `tests/SkillDraftReviewFlowComponents.test.tsx` — Tests for prototype skillDraft review flow (orphaned).

**Kept:**
- `renderer/components/skills/NewSkillWorkspaceV0.tsx` — **Active.** Imported and used by `SkillsPage.tsx` (the current mainline Skill creation UI). References `data-testid="new-skill-textarea"` heavily in `tests/SkillsPage.test.tsx`. The prototype path `renderer/components/new-skill/` contained a *different* NewSkillWorkspaceV0 (disconnected), while `renderer/components/skills/NewSkillWorkspaceV0.tsx` is the active implementation that replaced it.
- `tests/NewSkillWorkspaceV0.test.tsx` — Tests for the **active** `renderer/components/skills/NewSkillWorkspaceV0.tsx`, not the prototype. **Kept.**
- `tests/SkillsPage.test.tsx` — Tests the current SkillsPage which imports from `renderer/components/skills/NewSkillWorkspaceV0`. Its `new-skill-textarea` test IDs target the active component. **Kept.**
- All `shared/skillDraft*`, `shared/skillCreation*`, `shared/classificationRulesV0.ts`, `shared/runtime*` files — These are shared type/utility modules. Though they originated from the same prototype era, they are referenced by the active `renderer/components/skills/NewSkillWorkspaceV0.tsx`. **Kept.**
- All `main/runtime/**`, `main/ipc/**`, `preload/index.ts`, `shared/types.ts`, `renderer/components/skills/SkillPatternRenderer.tsx`, `renderer/components/skills/ExecutionSummaryPanel.tsx` — Not touched per task rules.

**Reason:**
The prototype directory `renderer/components/new-skill/` contained three files (`classificationRulesV0.ts`, `CreateSkillWorkspace.tsx`, `NewSkillWorkspaceV0.tsx`) that were completely disconnected from the active codebase:
- No non-prototype source file imported from `renderer/components/new-skill/`.
- `renderer/components/skills/NewSkillWorkspaceV0.tsx` (the active file) exists at a *different path* and is the one actually used by `SkillsPage.tsx`.
- The seven files under `renderer/components/skillDraft/` and `renderer/utils/skillDraftStore.ts` had zero imports from any non-prototype source file.
- Two test files (`SkillDraftRendererComponents.test.tsx`, `SkillDraftReviewFlowComponents.test.tsx`) tested only the prototype components and were deleted with them.
- `tests/NewSkillWorkspaceV0.test.tsx` and `tests/SkillsPage.test.tsx` reference the *active* path `renderer/components/skills/NewSkillWorkspaceV0` — they were **not** deleted.
- `vite.config.ts` and `tsconfig.json` had no references to the deleted paths.
- No `package.json` scripts referenced any deleted file.
- No `main/`, `preload/`, or `shared/` core files were modified.

**Verification:**
- Build: `npm run build`
- Tests: `npm test`
- Knip: `npx knip`
- Confirmed no runtime/main/preload/shared core files were modified.

---

## Appendix: Quick Reference — File Status Matrix

| File | Status | Section |
|---|---|---|
| `main/ipc/runtimeHandlers.ts` | **ACTIVE** — New runtime mainline | Do Not Delete |
| `main/runtime/runtimePlanBuilder.ts` | **ACTIVE** — New runtime mainline | Do Not Delete |
| `main/runtime/runtimeEngine.ts` | **ACTIVE** — New runtime mainline | Do Not Delete |
| `main/runtime/registry/runtimeExecutorRegistry.ts` | **ACTIVE** — New runtime mainline | Do Not Delete |
| `main/runtime/executors/environmentCheckExecutor.ts` | **ACTIVE** — New runtime mainline | Do Not Delete |
| `main/runtime/executors/markdownToWordExecutor.ts` | **ACTIVE** — New runtime mainline | Do Not Delete |
| `main/runtime/types/runtimeExecutor.ts` | **ACTIVE** — Type definitions for new mainline | Do Not Delete |
| `main/runtime/types/runtimeTypes.ts` | **ACTIVE** — Type definitions for new mainline | Do Not Delete |
| `main/ipc/runtimeControlledExecutionHandler.ts` | **LEGACY** — Unregistered | Section 5 |
| `main/services/runtimeReadOnlyExecutor.ts` | **LEGACY** — Only used by legacy handler | Section 5 |
| `main/services/runtimeNewOutputExecutor.ts` | **LEGACY** — Only used by legacy handler | Section 5 |
| `shared/controlledRuntimeExecution.ts` | **LEGACY** — Protocol types for legacy path | Section 5 |
| `main/ipc/skillExecutionHandlers.ts` | **MIXED** — Active + disabled channels | Section 6 |
| `preload/index.ts` (executeScript) | **LEGACY** — Preload API | Section 6 |
| `shared/types.ts` (ScriptResult etc.) | **LEGACY** — Type declarations | Section 6 |
| `ScriptPreview.tsx` | **LEGACY** — Renderer UI | Section 6 |
| `SkillResultRenderer.tsx` | **LEGACY** — Renderer UI | Section 6 |
| `scripts/diagnose-icon.cjs` | **CANDIDATE** — High confidence | Section 3.1 |
| `scripts/generate-icon.cjs` | **CANDIDATE** — High confidence | Section 3.1 |
| `scripts/devSkillCreationSimulation.ts` | **CANDIDATE** — High confidence | Section 3.2 |
| `scripts/runtime-result-smoke.cjs` | **CANDIDATE** — High confidence | Section 3.3 |
| `scripts/prepare-electron-builder-win-cache.cjs` | **CANDIDATE** — Medium confidence | Section 3.4 |
| `create_context_pack.*` | **CANDIDATE** — High confidence | Section 3.6 |
| `_fix_*.ps1`, `_run_test.cmd`, `report_stats.ps1` | **CANDIDATE** — High confidence | Section 3.7 |
| Root status/doc files | **CANDIDATE** — High confidence | Section 3.8 |
| `shared/skillPackageValidator.ts` | **CANDIDATE** — Medium confidence | Section 4.1 |
| `shared/skill*` (draft/creation files) | **CANDIDATE** — Medium confidence | Section 4.2 |
| `shared/runtime*` (type files) | **CANDIDATE** — Medium confidence | Section 4.3 |
| `shared/backupTypes.ts` | **CANDIDATE** — Medium confidence | Section 4.5 |
| `shared/classificationRulesV0.ts` | **CANDIDATE** — Medium confidence | Section 4.6 |
| `pptxgenjs` | **CANDIDATE** — Unused dependency | Section 7 |
| `electron-icon-builder` | **CANDIDATE** — Possibly unused dep | Section 7 |
| `png-to-ico` | **CANDIDATE** — Possibly unused dep | Section 7 |
| `rcedit` | **CANDIDATE** — Possibly unused dep | Section 7 |
| `sharp` | **CANDIDATE** — Possibly unused dep | Section 7 |