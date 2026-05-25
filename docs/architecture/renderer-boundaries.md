# Renderer Boundary Definitions v0

> **Status**: Architecture guardrail document — defines what the Renderer layer may and may not do.
>
> **Scope**: Protocol/documentation. No Renderer behavior changes.
>
> **Related**: `docs/architecture/runtime-boundaries.md`, `ARCHITECTURE.md`

---

## 1. Core Principle

**Renderer is UI-only.**

The Renderer layer is responsible for:
- Rendering the user interface
- Collecting user input
- Displaying results
- Managing local UI state (React components, form inputs, navigation)

The Renderer MUST NOT:
- Execute system-level operations directly
- Access filesystem, subprocess, or OS APIs
- Import modules from `main/`, `preload/`, or `database/`
- Import Node.js or Electron built-in modules
- Bypass the IPC protocol to perform Runtime actions
- Consume RuntimePlan for execution purposes

---

## 2. What Renderer Can Do

### UI Operations

| Operation | Allowed? | Mechanism |
|-----------|----------|-----------|
| Render components (React) | ✅ | Standard React rendering |
| Manage component state | ✅ | React state, context, hooks |
| Form input collection | ✅ | Controlled form elements |
| Client-side filtering/search | ✅ | Pure functions in `renderer/utils/` or `shared/` |
| Local UI routing | ✅ | Hash-based routing |
| Display IPC results | ✅ | Via `window.workspace` API |
| Animate UI elements | ✅ | `framer-motion`, CSS transitions |
| Scroll, resize, navigate | ✅ | DOM APIs |
| Keyboard/mouse event handling | ✅ | Standard event handlers |

### IPC Operations (via `window.workspace` API)

The Renderer communicates with the main process exclusively through the preload-exposed API on `window.workspace`:

| IPC call | Purpose | Allowed from Renderer? |
|----------|---------|------------------------|
| `workspace.skills.list()` | List all skills | ✅ Read-only |
| `workspace.skills.getById()` | Get skill details | ✅ Read-only |
| `workspace.skills.createProject()` | Create skill project | ✅ UI-level operation |
| `workspace.projects.list()` | List skill projects | ✅ Read-only |
| `workspace.skills.projects.saveForm()` | Save form data | ✅ UI-level data persistence |
| `workspace.ai.chat()` | Send chat message | ✅ AI interaction only |
| `workspace.ai.stream()` | Stream AI response | ✅ AI interaction only |
| `workspace.workspaces.list()` | List workspaces | ✅ Read-only |
| `workspace.workspaces.save()` | Save workspace | ✅ UI-level data persistence |
| `workspace.vault.*` | Knowledge Vault operations | ✅ Read-only UI operations |
| `workspace.settings.*` | Settings read/write | ✅ UI configuration |

### Direct Execution Bans

The following operations are **BANNED** from the Renderer layer:

| Operation | Risk | Enforcement |
|-----------|------|-------------|
| `import fs from 'fs'` | Filesystem bypass | Import lint rules |
| `import { spawn } from 'child_process'` | Process creation | Import lint rules |
| `import { ipcRenderer } from 'electron'` | Direct IPC bypass | Import lint rules |
| `import better-sqlite3 from 'better-sqlite3'` | Database bypass | Import lint rules |
| `import sql.js from 'sql.js'` | Database bypass | Import lint rules |
| `window.require('fs')` | Filesystem bypass | Code review |
| `window.require('child_process')` | Process creation | Code review |

---

## 3. Allowed Import Sources

### ✅ Safe for Renderer

```
renderer/components/**       (React components, no system logic)
renderer/hooks/**            (React hooks, UI state only)
renderer/lib/**              (UI utilities, DOM helpers)
renderer/utils/**            (Pure functions, data formatting)
renderer/styles/**           (CSS, styling)
shared/**                    (Pure types, validation — no I/O)
```

### ❌ BANNED in Renderer

```
main/**                      (Process, platform, services — BANNED)
main/ipc/**                  (IPC handlers — BANNED)
main/services/**             (System services — BANNED)
main/platform/**             (Platform-specific code — BANNED)
preload/**                   (Preload context bridge — BANNED)
database/**                  (Database layer — BANNED)
electron                     (Direct Electron API — BANNED)
fs, path, child_process, os  (Node.js built-ins — BANNED)
better-sqlite3, sql.js       (Database drivers — BANNED)
```

---

## 4. Renderer Boundary in the Architecture

```
┌─────────────────────────────────────────────────┐
│                   Renderer                      │
│  (UI-only — React components, form input,       │
│   display, local state)                         │
│                                                  │
│  Cannot import: main/, preload/, database/, fs,  │
│  child_process, electron, Node built-ins         │
└──────────────┬──────────────────────────────────┘
               │ IPC channel (preload bridge)
               ▼
┌─────────────────────────────────────────────────┐
│              Main Process                        │
│  (System logic — IPC handlers, services,         │
│   filesystem, subprocess, Runtime authority)     │
└─────────────────────────────────────────────────┘
```

---

## 5. UI-Only Patterns for Renderer-Initiated Operations

### Pattern: Read-Only Data Display

```
Renderer IPC call  ──→  Main handler  ──→  Return data
     ↑                                        │
     └────────────────────────────────────────┘
        (data displayed in UI — no system action)
```

### Pattern: User-Initiated Data Mutation

```
User clicks "Save" in Renderer
  → IPC: workspace.skills.projects.saveForm(data)
  → Main: validates, persists to DB
  → Returns success
  → Renderer: updates local state (optimistic or confirmed)
```

### Pattern: AI Interaction (No Execution)

```
User clicks "分析" in Renderer
  → IPC: workspace.ai.stream(...)
  → Main: calls AI provider
  → Stream: chunks flow through IPC
  → Renderer: renders streaming response
  → No filesystem access, no process spawning
```

### Pattern: Future Runtime Execution (Guarded)

```
Renderer displays "Preview" of RuntimePlan
  → User clicks "Confirm"
  → IPC: runtime.execute(planId)
  → Main: Execution Engine runs the plan
  → Returns ExecutionSummary
  → Renderer: displays result
```

**The Renderer NEVER initiates execution directly.**
It only sends a request through `window.workspace` IPC, and the main process validates and executes.

---

## 6. Current Enforcement

### Module-Level Enforcement

| Mechanism | Status | Details |
|-----------|--------|---------|
| `ARCHITECTURE.md` directory boundaries table | ✅ Documented | Section 1: Directory Boundaries |
| `shared/electron-api.d.ts` types | ✅ Present | Types the `window.workspace` API surface |
| Test-level import checks | 🔲 Future | Would verify no banned imports exist in renderer/ |
| Lint rules | 🔲 Future | ESLint `no-restricted-imports` for renderer/ |

### Import Check: Current Findings

| Source file in `renderer/` | Banned imports found? |
|---------------------------|----------------------|
| `renderer/App.tsx` | ✅ Clean — only imports from renderer/ and shared/ |
| `renderer/main.tsx` | ✅ Clean — renderer components only |
| `renderer/SkillsPage.tsx` | ✅ Clean — renderer components + shared/ |
| `renderer/WorkspaceFormPage.tsx` | ✅ Clean — renderer components + shared/ |
| `renderer/AIWorkspaceWindow.tsx` | ✅ Clean — renderer components + shared/ |
| `renderer/components/WorkspaceCard.tsx` | ✅ Clean — renderer components + shared/ |
| `renderer/components/ui/card.tsx` | ✅ Clean — shared utils only |

---

## 7. Boundary Invariant Rules

| # | Rule | Violation Risk | Enforcement Level |
|---|------|----------------|-------------------|
| 1 | Renderer must not import `fs`, `path`, `child_process`, `os`, `electron` | Filesystem/process bypass | Code review (future: lint) |
| 2 | Renderer must not import `main/` or `main/**` modules | Process boundary bypass | Code review (future: lint) |
| 3 | Renderer must not import `preload/` modules | Preload boundary bypass | Code review (future: lint) |
| 4 | Renderer must not import `database/` modules | Data layer bypass | Code review (future: lint) |
| 5 | Renderer must not import Node.js built-in modules | System API bypass | Code review (future: lint) |
| 6 | Renderer must not call `require()` for system modules | Module bypass | Code review |
| 7 | Renderer must only use `window.workspace` for system interaction | IPC protocol enforcement | Type system (`WorkspaceApi`) |
| 8 | Renderer must not consume RuntimePlan for execution | Execution authority bypass | Protocol type enforcement |
| 9 | All IPC calls from Renderer require explicit user action | Accidental system operations | UX design |
| 10 | Renderer must not bypass the preview → confirm flow for Runtime operations | Safety bypass | Future execution engine enforcement |

---

## 8. Comparison: Renderer vs Other Layers

| Aspect | Renderer | Shared | Main | Runtime |
|--------|----------|--------|------|---------|
| UI rendering | ✅ Primary role | ❌ | ❌ | ❌ |
| Pure data types | ⚠️ Import only | ✅ Primary role | ⚠️ Import only | ⚠️ Import only |
| Validation/normalization | ❌ | ✅ Pure functions | ⚠️ | ❌ |
| IPC handlers | ❌ | ❌ | ✅ Primary role | ❌ |
| Database access | ❌ | ❌ | ✅ Via IPC handlers | ❌ |
| Filesystem operations | ❌ | ❌ | ✅ Via services | ✅ Primary role |
| Subprocess management | ❌ | ❌ | ✅ Via services | ✅ Primary role |
| Execution authority | ❌ | ❌ | ✅ Confirmed-level | ✅ Full authority |
| AI integration | ⚠️ Display + input only | ❌ | ✅ Provider orchestration | ❌ |

---

## 9. Related Documentation

| Document | Purpose |
|----------|---------|
| `docs/architecture/runtime-boundaries.md` | Full runtime boundary definitions — Skill, Workspace, Runtime, Renderer |
| `docs/architecture/ARCHITECTURE.md` | Directory boundaries, IPC rules, dependency direction |
| `docs/ui/skill-center-ux.md` | Current Skill Center UX behavior and interaction rules |
| `shared/electron-api.d.ts` | Types the `window.workspace` API surface for Renderer consumption |
| `shared/types.ts` | `WorkspaceApi` interface — the IPC API surface |
| `shared/runtimeBoundaries.ts` | Protocol guard types: layer authority verification |