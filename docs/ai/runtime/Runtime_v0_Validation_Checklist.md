# Runtime v0 Validation Checklist

> **Phase:** Post-Phase 4 — Controlled Runtime Execution v0 Validation Readiness
> **Scope:** `read_only`, `new_output` only
> **Platforms:** macOS, Windows
> **Last Updated:** 2026-05-26

---

## 1. Architecture Enforcement Verification

Before validating any execution, confirm the architecture is intact:

- [ ] **main = sole execution authority**
  - [ ] All system/shell/fs access is in `main/` only
  - [ ] `main/ipc/runtimeControlledExecutionHandler.ts` is the **only** entry point for runtime requests
  - [ ] `main/services/runtimeReadOnlyExecutor.ts` is called **only** from the handler
  - [ ] `main/services/runtimeNewOutputExecutor.ts` is called **only** from the handler

- [ ] **renderer = zero execution authority**
  - [ ] No `child_process`, `fs`, `os`, or `path` imports in `renderer/`
  - [ ] No direct IPC `invoke` calls bypassing the preload bridge
  - [ ] `skill:requestControlledRuntimeExecution` is the **only** IPC channel for runtime execution

- [ ] **AI = zero execution authority**
  - [ ] No `execute`, `run`, `spawn`, `exec`, or `shell` calls from AI-generated content
  - [ ] All AI output passes through `SafeTaskSpec` → `RuntimePlan` only
  - [ ] No AI → shell pipeline exists

---

## 2. Protocol Chain Verification

- [ ] **Requirement Review** — `requirementReviewId` is non-empty and corresponds to a completed review
- [ ] **Install Confirmation** — `installConfirmationId` is non-empty and corresponds to a completed confirmation
- [ ] **Runtime Gate** — `gateReviewId` is non-empty and `gateDecision === "allow_candidate"`
- [ ] **Main Runtime Boundary** — handler executes in `main` process only
- [ ] **Install Runtime** — explicitly skipped in Phase 4 (no-op)
- [ ] **Verification** — result contains `chainVerification` with correct 7-step chain
- [ ] **Summary** — result contains at least one summary item

---

## 3. read_only Validation Cases

### 3.1 Happy Path — Read Allowed Files

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 1a | Read single `.ts` file | `inspectedFiles` length = 1, content matches source |
| 1b | Read single `.md` file | `inspectedFiles` length = 1, content matches source |
| 1c | Read single `.json` file | `inspectedFiles` length = 1, content matches source |
| 1d | Read multiple files (mixed extensions) | `inspectedFiles` length = N, each entry has correct metadata |
| 1e | Read from a folder with allowed files | Recursive enumeration collects all allowed files |
| 1f | Read empty file list + empty folder list | `inspectedFiles` = [], `errors` = [], `state = "succeeded"` |

### 3.2 Extension Filtering

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 2a | Request `.exe` file | Skipped with error "跳过不支持的文件类型" |
| 2b | Request `.dll` file | Skipped with error "跳过不支持的文件类型" |
| 2c | Request `.bin` file | Skipped with error |
| 2d | Request `.wasm` file | Skipped with error |
| 2e | Mixed allowed + disallowed files | Allowed files read, disallowed files skipped with errors |

### 3.3 File Size Enforcement

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 3a | Read file exactly at 1 MB boundary | `inspectedFiles` length = 1, content truncated to 2000 chars |
| 3b | Read file exceeding 1 MB | Skipped with error "跳过过大文件" |
| 3c | Read 0-byte file | `inspectedFiles` length = 1, content = "" |

### 3.4 Error Recovery

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 4a | Non-existent file path | Error reported, execution continues, `state = "succeeded"` |
| 4b | Permission denied on file | Error reported, execution continues |
| 4c | Path is a directory (not file) | Skipped with "跳过非文件路径" |
| 4d | Symbolic link target | Follows symlink, reads target if allowed |
| 4e | Mix of valid + invalid paths | Valid files read, invalid skipped, `state = "succeeded"` |

---

## 4. new_output Validation Cases

### 4.1 Happy Path — Create Output Files

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 5a | Create single `.txt` output file | `createdFiles` length = 1, file exists on disk |
| 5b | Create single `.json` output file | `createdFiles` length = 1, file exists on disk |
| 5c | Create multiple output files | `createdFiles` length = N, all files exist on disk |
| 5d | Create file in nested subdirectory | Directories auto-created, file written correctly |
| 5e | Empty output files array | `createdFiles` = [], `errors` = [], `state = "succeeded"` |

### 4.2 Path Traversal Rejection

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 6a | Path with `../` leaving workspace | Rejected with "拒绝" error |
| 6b | Absolute path outside workspace | Rejected with "拒绝" error |
| 6c | Path using `..` at the beginning | Rejected with "拒绝" error |
| 6d | Encoded traversal (`%2e%2e%2f`) | Rejected (boundary checks normalized path) |

### 4.3 Overwrite Protection

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 7a | Create file that already exists | Rejected with "已存在" error |
| 7b | Create file, delete, create again | Second creation succeeds (file no longer exists) |

### 4.4 Error Recovery

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 8a | Write permission denied to output directory | Error reported, execution continues |
| 8b | Disk full scenario | Error reported with appropriate message |
| 8c | Mix of valid + invalid output paths | Valid files created, invalid skipped with errors |
| 8d | Output path points to existing directory (collision) | Rejected — exists but not a regular file |

---

## 5. Handler-Level Validation Cases

### 5.1 Request Validation

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 9a | `confirmedByUser = false` | `state = "blocked"`, `error.code = "REQUEST_BLOCKED"` |
| 9b | Empty `requirementReviewId` | `state = "blocked"` |
| 9c | Empty `installConfirmationId` | `state = "blocked"` |
| 9d | `gateDecision = "blocked"` | `state = "blocked"` |
| 9e | `riskLevel = "high_risk"` | `state = "blocked"` |
| 9f | `riskLevel = "blocked"` | `state = "blocked"` |
| 9g | Empty `skillId` | `state = "blocked"` |
| 9h | Empty `id` | `state = "blocked"` |

### 5.2 Action Scope — Mutation Rejection

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 10a | `allowedActions` contains `write_files` | `state = "blocked"`, `error.code = "ACTION_NOT_ALLOWED"` |
| 10b | `allowedActions` contains `install_dependencies` | `state = "blocked"` |
| 10c | `allowedActions` contains `delete_files` | `state = "blocked"` |
| 10d | `allowedActions` contains `modify_system` | `state = "blocked"` |
| 10e | `allowedActions` contains `overwrite_files` | `state = "blocked"` |
| 10f | `allowedActions` contains `uninstall_dependencies` | `state = "blocked"` |
| 10g | `allowedActions` contains `unrestricted_subprocess` | `state = "blocked"` |
| 10h | `allowedActions` contains `freeform_shell` | `state = "blocked"` |
| 10i | `allowedActions` contains `multi_step_agent` | `state = "blocked"` |
| 10j | `allowedActions` contains `autonomous_runtime` | `state = "blocked"` |

### 5.3 Summary Discipline

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 11a | Success result has `chainVerification.chainComplete = true` | 7 steps all verified or skipped |
| 11b | Blocked result has `chainVerification.steps.length === 7` | Even blocked requests get full chain |
| 11c | Success summary references actual execution actions | `"只读文件检查"` or `"新建输出文件"` |
| 11d | Blocked summary does NOT contain `"执行成功"` or `"已执行"` |
| 11e | Blocked summary does NOT reference script execution terms |

### 5.4 Timestamp Discipline

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 12a | Success result has both `startedAt` and `finishedAt` | Valid ISO timestamps |
| 12b | Blocked result has **neither** `startedAt` nor `finishedAt` | Never executed, no timestamps |

---

## 6. Cross-Platform Path Tests (Mac vs Windows)

### 6.1 macOS-specific

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 13a | Read file from `~/Documents/` | Resolves to absolute path, reads correctly |
| 13b | Output to `./output/` (relative path) | Resolves relative to workspace dir |
| 13c | Symlinked paths within workspace | Follows symlink correctly |
| 13d | Case-sensitive filename check | `/workspace/File.txt` ≠ `/workspace/file.txt` |

### 6.2 Windows-specific

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 14a | Read file from `C:\Users\...` | Forward-slash normalized path works |
| 14b | Output to `C:\Workspace\output\` | Drive-letter paths handled correctly |
| 14c | Backslash paths (`C:\Users\...`) | Normalized to forward-slash internally |
| 14d | Long path (>260 chars) on Windows | `\\?\` prefix handling if needed |
| 14e | Read-only filesystem (AppData) | Permission check triggers correct error |

---

## 7. Integration Test Cases

| # | Test | Expected Result | Manual Check |
|---|------|----------------|--------------|
| 15a | Full `read_only` request via IPC | Handler receives, validates, executes, returns result |
| 15b | Full `new_output` request via IPC | Handler receives, validates, executes, returns result |
| 15c | Request with both `read_only` + `new_output` | Both execute, combined summary |
| 15d | Request with neither action | `state = "succeeded"`, summary contains "无操作" |
| 15e | Concurrent requests (multiple skills) | Each handled independently, no state leakage |

---

## 8. Preload Bridge Verification

- [ ] `preload/index.ts` exposes `requestControlledRuntimeExecution` method
- [ ] Method calls `ipcRenderer.invoke("skill:requestControlledRuntimeExecution", request)`
- [ ] Result is properly typed as `ControlledRuntimeExecutionResult`
- [ ] No execution logic in preload — only IPC bridge

---

## 9. Shared Protocol Guards

- [ ] `shared/controlledRuntimeExecution.ts` is **pure** (no Node/fs/process/IPC imports)
- [ ] `canCreateControlledRuntimeExecutionRequest()` validates all Phase 2 chain IDs
- [ ] `createControlledRuntimeChainVerification()` produces correct 7-step chain
- [ ] `createBlockedControlledRuntimeExecutionResult()` creates correctly shaped blocked result
- [ ] All functions are deterministic (no side effects, no I/O)
- [ ] Types are exported and available to `main/`, `renderer/`, `shared/`

---

## 10. Summary

| Area | Total Checks | Status |
|------|-------------|--------|
| Architecture enforcement | 6 | ☐ |
| Protocol chain | 7 | ☐ |
| read_only happy path | 6 | ☐ |
| read_only extension filtering | 5 | ☐ |
| read_only file size | 3 | ☐ |
| read_only error recovery | 5 | ☐ |
| new_output happy path | 5 | ☐ |
| new_output path traversal | 4 | ☐ |
| new_output overwrite protection | 2 | ☐ |
| new_output error recovery | 4 | ☐ |
| Request validation | 8 | ☐ |
| Action scope mutation rejection | 10 | ☐ |
| Summary discipline | 5 | ☐ |
| Timestamp discipline | 2 | ☐ |
| macOS-specific | 4 | ☐ |
| Windows-specific | 5 | ☐ |
| Integration tests | 5 | ☐ |
| Preload bridge | 4 | ☐ |
| Shared protocol guards | 5 | ☐ |
| **Total** | **95** | **0/95 ☐** |

---

## Known Limitations

See `docs/ai/runtime/Runtime_v0_Known_Limitations.md` for the companion document detailing all known restrictions, deferred features, and Phase 4 scope boundaries.