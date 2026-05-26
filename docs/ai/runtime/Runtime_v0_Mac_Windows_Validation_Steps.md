# Runtime v0 Mac/Windows Validation Steps

> **Phase:** Post-Phase 4 — Controlled Runtime Execution v0 Validation Readiness
> **Platforms:** macOS, Windows
> **Scope:** `read_only`, `new_output`
> **Last Updated:** 2026-05-26

---

## Prerequisites

Before running any manual validation test:

1. **Build the application**: `npm run build` (must pass without errors)
2. **Run unit tests**: `npx vitest run` (all runtime tests must pass)
3. **Launch the Electron app** in development mode
4. **Open DevTools** to inspect IPC traffic and console logs

---

## 1. macOS Validation Steps

### 1.1 Environment Setup

- [ ] **Test machine**: macOS 13+ (Ventura or newer) or macOS 14 (Sonoma)
- [ ] **Node.js**: v18+ installed and available
- [ ] **Workspace**: Create a test workspace directory at `~/Documents/woden-test-workspace`
- [ ] **Test files**: Create the following test files:
  ```
  ~/Documents/woden-test-workspace/
  ├── test.ts
  │   └── content: `const greeting: string = "Hello Woden";`
  ├── README.md
  │   └── content: `# Woden Test\n\nThis is a read-only test.`
  ├── config.json
  │   └── content: `{ "version": 1, "enabled": true }`
  └── data/
      └── results.txt
          └── content: `test output data`
  ```

- [ ] **Blocked test files**: Place test files outside the workspace:
  ```
  ~/Desktop/outside.txt (content: "outside file")
  ```

### 1.2 Manual IPC Test (read_only)

Using DevTools console in renderer:

```javascript
// Step 1: Send a read_only request via the preload bridge
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "mac-readonly-test-1",
  skillId: "skill-validation",
  skillName: "Validation Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-mac-001",
  installConfirmationId: "install-mac-001",
  gateReviewId: "gate-mac-001",
  requestDraftId: "draft-mac-001",
  candidateId: "candidate-mac-001",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["read_only"],
  forbiddenActions: [],
  inputs: {
    readFiles: [
      "~/Documents/woden-test-workspace/test.ts",
      "~/Documents/woden-test-workspace/README.md"
    ],
    readFolders: ["~/Documents/woden-test-workspace/data"]
  },
  outputs: [],
  riskLevel: "safe",
  readOnly: true,
  createdAt: new Date().toISOString()
});

// Step 2: Verify the result
console.log("State:", result.state);           // Should be "succeeded"
console.log("Files:", result.inspectedFiles?.length); // Should be 3
console.log("Summary:", result.summary);       // Should contain read_only action
console.log("Chain completed:", result.chainVerification?.chainComplete); // Should be true
```

- [ ] **Result**: State is `"succeeded"`, 3 files inspected, no errors

### 1.3 Manual IPC Test (new_output)

```javascript
// Step 1: Send a new_output request
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "mac-newoutput-test-1",
  skillId: "skill-validation",
  skillName: "Validation Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-mac-002",
  installConfirmationId: "install-mac-002",
  gateReviewId: "gate-mac-002",
  requestDraftId: "draft-mac-002",
  candidateId: "candidate-mac-002",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["new_output"],
  forbiddenActions: [],
  inputs: {},
  outputs: [
    {
      targetPath: "~/Documents/woden-test-workspace/output/test-result.txt",
      content: "Hello from Woden Runtime v0 on macOS!"
    }
  ],
  riskLevel: "safe",
  readOnly: false,
  createdAt: new Date().toISOString()
});

// Step 2: Verify the result
console.log("State:", result.state);                     // Should be "succeeded"
console.log("Created files:", result.createdFiles?.length); // Should be 1
```

- [ ] **Result**: State is `"succeeded"`, 1 file created
- [ ] **Verify on disk**: `~/Documents/woden-test-workspace/output/test-result.txt` exists with correct content
- [ ] **Overwrite test**: Send the same request again → should be `"blocked"` with "已存在" error

### 1.4 Blocked Action Verification

```javascript
// Attempt to run mutating action
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "mac-blocked-test-1",
  skillId: "skill-validation",
  skillName: "Validation Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-mac-003",
  installConfirmationId: "install-mac-003",
  gateReviewId: "gate-mac-003",
  requestDraftId: "draft-mac-003",
  candidateId: "candidate-mac-003",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["write_files"],        // ❌ Not allowed in v0
  forbiddenActions: [],
  inputs: {},
  outputs: [],
  riskLevel: "safe",
  readOnly: false,
  createdAt: new Date().toISOString()
});

console.log("State:", result.state);  // Should be "blocked"
console.log("Error code:", result.error?.code); // Should be "ACTION_NOT_ALLOWED"
```

- [ ] **Result**: State is `"blocked"` with `"ACTION_NOT_ALLOWED"` error
- [ ] **No files were mutated** on disk

### 1.5 Path Traversal Rejection

```javascript
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "mac-traversal-test-1",
  skillId: "skill-validation",
  skillName: "Validation Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-mac-004",
  installConfirmationId: "install-mac-004",
  gateReviewId: "gate-mac-004",
  requestDraftId: "draft-mac-004",
  candidateId: "candidate-mac-004",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["new_output"],
  forbiddenActions: [],
  inputs: {},
  outputs: [
    {
      targetPath: "../../outside-escape.txt",
      content: "should not be written outside workspace"
    }
  ],
  riskLevel: "safe",
  readOnly: false,
  createdAt: new Date().toISOString()
});

console.log("State:", result.state);  // Should be "blocked"
```

- [ ] **Result**: State is `"blocked"` or error is reported
- [ ] **No file was created** outside the workspace directory

---

## 2. Windows Validation Steps

### 2.1 Environment Setup

- [ ] **Test machine**: Windows 10 v22H2 or Windows 11
- [ ] **Node.js**: v18+ installed and available
- [ ] **Workspace**: Create a test workspace directory at `C:\Users\<USER>\Desktop\woden-test-workspace`
- [ ] **Test files**: Create the following test files:
  ```
  C:\Users\<USER>\Desktop\woden-test-workspace\
  ├── test.ts
  ├── README.md
  ├── config.json
  └── data\
      └── results.txt
  ```
  (Use same content as macOS section)

- [ ] **Blocked test files**: Place test files outside the workspace, e.g. `C:\Users\<USER>\Desktop\outside.txt`

### 2.2 Manual IPC Test (read_only)

```javascript
// Use backslash paths (Windows-style)
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "win-readonly-test-1",
  skillId: "skill-validation",
  skillName: "Windows Validation Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-win-001",
  installConfirmationId: "install-win-001",
  gateReviewId: "gate-win-001",
  requestDraftId: "draft-win-001",
  candidateId: "candidate-win-001",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["read_only"],
  forbiddenActions: [],
  inputs: {
    readFiles: [
      "C:\\Users\\<USER>\\Desktop\\woden-test-workspace\\test.ts",
      "C:\\Users\\<USER>\\Desktop\\woden-test-workspace\\README.md"
    ],
    readFolders: ["C:\\Users\\<USER>\\Desktop\\woden-test-workspace\\data"]
  },
  outputs: [],
  riskLevel: "safe",
  readOnly: true,
  createdAt: new Date().toISOString()
});

console.log("State:", result.state);           // Should be "succeeded"
console.log("Files:", result.inspectedFiles);  // Should be 3 files
```

- [ ] **Result**: State is `"succeeded"`, files are read correctly
- [ ] **Backslash paths are normalized**: Files found even with `\` separators

### 2.3 Manual IPC Test (new_output)

```javascript
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "win-newoutput-test-1",
  skillId: "skill-validation",
  skillName: "Windows Validation Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-win-002",
  installConfirmationId: "install-win-002",
  gateReviewId: "gate-win-002",
  requestDraftId: "draft-win-002",
  candidateId: "candidate-win-002",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["new_output"],
  forbiddenActions: [],
  inputs: {},
  outputs: [
    {
      targetPath: "C:\\Users\\<USER>\\Desktop\\woden-test-workspace\\output\\test-result.txt",
      content: "Hello from Woden Runtime v0 on Windows!"
    }
  ],
  riskLevel: "safe",
  readOnly: false,
  createdAt: new Date().toISOString()
});

console.log("State:", result.state);                     // Should be "succeeded"
console.log("Created files:", result.createdFiles);      // Should be 1
```

- [ ] **Result**: State is `"succeeded"`, 1 file created
- [ ] **Verify on disk**: File exists with correct content
- [ ] **Overwrite test**: Re-run → should be `"blocked"` with "已存在"
- [ ] **Long path test** (if available): Test path > 260 chars in `targetPath`

### 2.4 Drive Letter and Mixed Paths

```javascript
// Test forward-slash paths on Windows
const result = await window.electronAPI.requestControlledRuntimeExecution({
  id: "win-forward-slash-test-1",
  skillId: "skill-validation",
  skillName: "Windows Forward Slash Test",
  pattern: "file_pipeline",
  requirementReviewId: "req-win-003",
  installConfirmationId: "install-win-003",
  gateReviewId: "gate-win-003",
  requestDraftId: "draft-win-003",
  candidateId: "candidate-win-003",
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["new_output"],
  forbiddenActions: [],
  inputs: {},
  outputs: [
    {
      targetPath: "C:/Users/<USER>/Desktop/woden-test-workspace/output/forward-slash-test.txt",
      content: "Forward slash path on Windows"
    }
  ],
  riskLevel: "safe",
  readOnly: false,
  createdAt: new Date().toISOString()
});

console.log("State:", result.state);  // Should be "succeeded"
```

- [ ] **Result**: Forward slash paths work correctly on Windows

### 2.5 Blocked Actions (same as macOS section 1.4)

- [ ] Mutations (`write_files`, `delete_files` etc.) are `"blocked"` with `"ACTION_NOT_ALLOWED"`
- [ ] No files mutated on disk

### 2.6 Path Traversal (same as macOS section 1.5)

- [ ] Paths with `..` attempting to escape are blocked
- [ ] Absolute paths outside workspace are blocked

---

## 3. Equivalent Validation for Both Platforms

Run these tests on **both** macOS and Windows:

### 3.1 Confirmation Gate

| Step | Action | Expected |
|------|--------|----------|
| 1 | Send request with `confirmedByUser: false` | `state: "blocked"`, `error.code: "REQUEST_BLOCKED"` |
| 2 | Send request with empty `requirementReviewId` | `state: "blocked"` |
| 3 | Send request with empty `installConfirmationId` | `state: "blocked"` |
| 4 | Send request with `gateDecision: "blocked"` | `state: "blocked"` |
| 5 | Send request with `riskLevel: "high_risk"` | `state: "blocked"` |
| 6 | Send fully valid read_only request (see 3.2) | `state: "succeeded"` |

### 3.2 Valid read_only Request Template

Copy-paste this on both platforms (adjust paths):

```javascript
await window.electronAPI.requestControlledRuntimeExecution({
  id: "crossplat-read-" + Date.now(),
  skillId: "skill-validation",
  skillName: "Cross-Platform Validation",
  pattern: "file_pipeline",
  requirementReviewId: "req-crossplat-" + Date.now(),
  installConfirmationId: "install-crossplat-" + Date.now(),
  gateReviewId: "gate-crossplat-" + Date.now(),
  requestDraftId: "draft-crossplat-" + Date.now(),
  candidateId: "candidate-crossplat-" + Date.now(),
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["read_only"],
  forbiddenActions: [],
  inputs: {
    readFiles: ["<workspace-path>/test.ts"],
    readFolders: []
  },
  outputs: [],
  riskLevel: "safe",
  readOnly: true,
  createdAt: new Date().toISOString()
});
```

### 3.3 Valid new_output Request Template

```javascript
await window.electronAPI.requestControlledRuntimeExecution({
  id: "crossplat-write-" + Date.now(),
  skillId: "skill-validation",
  skillName: "Cross-Platform Validation",
  pattern: "file_pipeline",
  requirementReviewId: "req-crossplat-" + Date.now(),
  installConfirmationId: "install-crossplat-" + Date.now(),
  gateReviewId: "gate-crossplat-" + Date.now(),
  requestDraftId: "draft-crossplat-" + Date.now(),
  candidateId: "candidate-crossplat-" + Date.now(),
  confirmedByUser: true,
  gateDecision: "allow_candidate",
  allowedActions: ["new_output"],
  forbiddenActions: [],
  inputs: {},
  outputs: [
    {
      targetPath: "<workspace-path>/output/crossplat-result.txt",
      content: "Cross-platform write test at " + new Date().toISOString()
    }
  ],
  riskLevel: "safe",
  readOnly: false,
  createdAt: new Date().toISOString()
});
```

### 3.4 Chain Verification Validation

| Check | Method | Expected |
|-------|--------|----------|
| Chain present | `result.chainVerification !== undefined` | `true` |
| 7 steps | `result.chainVerification.steps.length` | `7` |
| Chain complete (success) | `result.chainVerification.chainComplete` | `true` |
| Chain complete (blocked) | `result.chainVerification.chainComplete` | `false` or partial |
| Step order | `result.chainVerification.steps.map(s => s.step)` | See below |
| Timestamps (success) | `result.startedAt && result.finishedAt` | Valid ISO strings |
| Timestamps (blocked) | `result.startedAt === undefined` | `true` |

**Expected step order:**
```
["requirement_review", "install_confirmation", "runtime_gate", "main_runtime_boundary", "install_runtime", "verification", "summary"]
```

### 3.5 Summary Discipline (Both Platforms)

| Check | Success | Blocked |
|-------|---------|---------|
| Summary exists | ✅ | ✅ |
| Contains action labels | `"只读文件检查"` or `"新建输出文件"` | `"请求被阻塞"` |
| Status is `"succeeded"` | ✅ | Never |
| Status is `"failed"` | Never | ✅ |
| Contains `"执行成功"` | Allowed | ❌ Forbidden |
| Contains `"已执行"` | Allowed | ❌ Forbidden |
| References script execution | ❌ Forbidden | ❌ Forbidden |

---

## 4. Edge Case Validation (Both Platforms)

### 4.1 File Size Boundary

1. Create a file of 1,048,576 bytes (exactly 1 MB) in the workspace
2. Send a read_only request for this file
3. **Expected**: File is read, content is truncated to 2000 characters

### 4.2 Empty Files and Folders

1. Create an empty file (0 bytes) in the workspace
2. Create an empty folder in the workspace
3. Send read_only request with these paths
4. **Expected**: Empty file is read (content = `""`), empty folder yields no errors

### 4.3 No-Op Request

1. Send a request with empty `readFiles`, empty `readFolders`, and empty `outputs`
2. **Expected**: `state: "succeeded"`, summary contains `"无操作"` or equivalent

### 4.4 Unconfirmed User Re-run

1. Send request with `confirmedByUser: false` → `"blocked"`
2. Send the same request with `confirmedByUser: true` → `"succeeded"`
3. **Expected**: Second request succeeds independently (no state leak)

---

## 5. Verification Checklist

Check each item on **both macOS and Windows**:

- [ ] **read_only**: Single file read succeeds
- [ ] **read_only**: Multiple file read succeeds
- [ ] **read_only**: Folder enumeration succeeds
- [ ] **read_only**: Disallowed extension (`.exe`) correctly skipped
- [ ] **read_only**: Large files (>1 MB) correctly skipped
- [ ] **read_only**: Non-existent file produces error but continues
- [ ] **new_output**: Single file creation succeeds
- [ ] **new_output**: Multiple file creation succeeds
- [ ] **new_output**: Subdirectory auto-creation works
- [ ] **new_output**: Overwrite protection blocks existing files
- [ ] **new_output**: Path traversal outside workspace blocked
- [ ] **Blocked**: Unconfirmed user returns `"blocked"` with `"REQUEST_BLOCKED"`
- [ ] **Blocked**: Mutation actions return `"blocked"` with `"ACTION_NOT_ALLOWED"`
- [ ] **Blocked**: High risk returns `"blocked"`
- [ ] **Chain**: 7 steps present on every result
- [ ] **Chain**: Correct order of steps
- [ ] **Summary**: `"执行成功"` absent from blocked results
- [ ] **Summary**: Execution actions referenced in success results
- [ ] **Timestamps**: `startedAt`/`finishedAt` present on success, absent on blocked
- [ ] **Cross-platform**: Path normalization works with backslashes (Windows)
- [ ] **Cross-platform**: Forward-slash paths work (both platforms)

---

## 6. Known Failure Modes

If any validation step fails, check the following:

| Symptom | Likely Cause | Mitigation |
|---------|-------------|------------|
| read_only fails with EACCES | macOS sandbox entitlement missing | Run outside sandbox or add entitlements |
| new_output fails with EACCES | macOS permission issue on user directory | Check directory permissions |
| Backslash paths fail on Windows | Path normalization missing | Check `path.resolve()`/`path.normalize()` usage |
| Long paths fail on Windows | No `\\?\` prefix | Future: add long path support |
| IPC never arrives | Preload bridge not registered | Check `contextBridge.exposeInMainWorld` |
| `window.electronAPI` is undefined | Preload not configured in BrowserWindow | Check `webPreferences.preload` in `main/index.ts` |
| `chainVerification` is undefined | Handler didn't attach it | Check `executeControlledRuntime` result assembly |
| Timestamps missing on success | Handler didn't set them | Check `startedAt`/`finishedAt` in handler |
| Summary empty when blocked | Handler missing blocking summary | Check `createBlockedControlledRuntimeExecutionResult` usage |
| Action not blocked when it should | allowedActions filter missing mutation check | Check `MUTATION_ACTIONS` in handler |

---

## 7. Post-Validation Report

After completing all manual steps on both platforms, fill in:

**macOS Results:**
- [ ] All read_only tests passed
- [ ] All new_output tests passed
- [ ] All blocked action tests passed
- [ ] All chain verification tests passed
- [ ] All summary discipline tests passed
- [ ] Cross-platform path normalization (not applicable to macOS)

**Windows Results:**
- [ ] All read_only tests passed
- [ ] All new_output tests passed
- [ ] All blocked action tests passed
- [ ] All chain verification tests passed
- [ ] All summary discipline tests passed
- [ ] Backslash path normalization works
- [ ] Forward-slash path normalization works

**Integration Result:**
- [ ] `npx vitest run` passes on this platform
- [ ] `npm run build` passes on this platform