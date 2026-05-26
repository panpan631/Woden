# Runtime Boundary Definitions v0

> **Status**: Architecture guardrail document — defines execution authority boundaries between Skill, Workspace, Runtime, and Renderer.
>
> **Scope**: Protocol/documentation. No Runtime execution behavior changes.

---

## 1. Core Architecture Definitions

### 1.1 Skill

**A Skill is:**
- a capability definition registered in the Skill Hub
- UI metadata (name, description, icon, category, version)
- input/output structure (input schema fields, output format)
- optional Runtime binding — a Skill may reference Runtime capabilities through structured protocol only
- optional AI interaction flow (prompt template, model binding)

**A Skill MAY:**
- open an interactive workspace (Skill tab with form fields)
- collect user input through structured form fields
- display AI-generated results in the Skill workspace
- generate previews of output before execution
- reference Runtime capabilities via SafeTaskSpec/RuntimePlan protocol
- be referenced by Workspace cards

**A Skill MUST NOT:**
- directly execute filesystem mutations
- directly spawn subprocesses
- directly perform actions within Runtime authority
- directly install dependencies
- directly bypass Runtime confirmation
- directly access Node.js/Electron APIs
- directly import `main/` or `preload/` modules

**Important clarification:**
Opening a Skill from the Skill Center is NOT Runtime execution.
Opening creates a UI workspace context — no system authority is granted.

**Examples:**

| Type | Examples | Runtime Binding |
|------|----------|-----------------|
| Interactive Skill | Product Manager Document Skill, AI analysis Skill, structured generation Skill | None — UI + AI only |
| Runtime Skill | PDF rename, Markdown → Word, batch file rename | Yes — SafeTaskSpec → RuntimePlan → execution with preview + confirmation |

Both types may open normally from Skill Center.
Only Runtime Skills reach the execution boundary.

---

### 1.2 Workspace

**A Workspace is:**
- a contextual organization unit
- a project scope for grouping resources
- a card-based launcher surface
- a long-lived working context with persistent state

**A Workspace MAY:**
- reference Skills — Workspace cards can launch/open a Skill context
- attach Skill references to cards as launcher bindings
- organize resources (files, notes, conversations)
- provide contextual inputs to Skills
- display Skill results and execution summaries

**A Workspace MUST NOT:**
- own or delegate Runtime authority
- bypass Runtime confirmation
- execute destructive system actions directly
- directly access filesystem or process APIs
- directly import `main/` modules

**Workspace Reference Model:**
- "引用到工作区" (Reference to Workspace) — a card bound to a Skill
- "Workspace reference" — a non-executing binding that launches a Skill context
- "Workspace launcher binding" — a card-level pointer to a Skill definition

Workspace cards can launch/open a Skill context.
This does NOT grant Runtime authority automatically.
A Skill opened from a Workspace card still requires explicit Runtime confirmation for any execution action.

---

### 1.3 Runtime

**Runtime is the sole execution authority.**

Only Runtime MAY:
- execute filesystem mutations (create, modify, delete files/directories)
- spawn subprocesses
- install dependencies
- execute scripts
- mutate user files
- perform destructive operations
- manage sandbox execution
- generate execution summaries
- consume RuntimePlan (the deterministic execution contract)
- manage audit logging of system actions

**Runtime authority flows through this protocol chain:**
```
Skill (capability definition)
  → SafeTaskSpec (parsed from AI output)
  → Runtime Mapper (compiles to RuntimePlan)
  → RuntimePlan (frozen execution contract)
  → [Future] Execution Engine (consumes RuntimePlan only)
```

**Runtime constraints (v0):**
- All execution flows requiring system authority MUST pass through Runtime.
- RuntimePlan is the single authoritative representation of execution intent.
- No other representation (raw AI text, parsed JSON, UI state) may be used at execution time.
- RuntimePlan is deeply frozen at compile time — immutable after creation.
- v0 repair policy is abort-only — no retry, no rollback, no repair semantics.

**Runtime MUST NOT:**
- be bypassed by any other layer
- expose execution authority to Renderer or shared modules
- accept execution commands from non-RuntimePlan sources
- embed UI logic or rendering concerns

---

### 1.4 Renderer

**Renderer is UI-only.**

Renderer MAY:
- render review surfaces (preview, confirmation dialogs)
- render previews of execution results
- manage local UI state (component state, React context, form input)
- collect user input (form fields, selections, text entry)
- display execution summaries produced by Runtime
- display Skill form UI and AI output
- manage Skill Center navigation and category filtering

**Renderer MUST NOT:**
- directly execute scripts
- directly access filesystem authority (no `fs`, `path`, `child_process`)
- directly spawn processes
- bypass Runtime authority
- import `main/` or `main/services/` or `main/platform/` modules
- import `database/` modules
- import Node.js or Electron built-in modules
- consume RuntimePlan for execution purposes
- call `window.workspace` APIs that perform Runtime actions without user confirmation

**Current enforcement:**
Renderer import bans are documented in `ARCHITECTURE.md` Section 1 (Directory Boundaries table).
The file `shared/electron-api.d.ts` types the `window.workspace` API surface available to Renderer.

---

## 2. Interactive vs Runtime Skills

### 2.1 Interactive Skill

An Interactive Skill is a UI + AI interaction flow that may never touch Runtime.

**Characteristics:**
- Pure form-based input and AI output
- No filesystem mutations
- No subprocess execution
- No dependency installation
- Output is displayed in the Skill workspace or exported via UI mechanisms
- Examples: Product Manager Document Skill, AI analysis Skill, structured generation Skill

**Architectural constraints:**
```
Interactive Skill flow:
  Skill Center → Skill Tab (form) → AI call → Display result
  No RuntimePlan, no execution authority.
```

### 2.2 Runtime Skill

A Runtime Skill is a capability that eventually reaches Runtime execution.

**Characteristics:**
- Produces a SafeTaskSpec from AI output (or structured user intent)
- Goes through Runtime Mapper to compile a RuntimePlan
- Requires preview + confirmation before execution
- Execution is managed by Runtime (future Execution Engine)
- Examples: PDF rename, Markdown → Word, batch file rename

**Architectural constraints:**
```
Runtime Skill flow:
  Skill Center → Skill Tab (form) → AI call → SafeTaskSpec → Runtime Mapper → RuntimePlan → [Preview] → [Confirmation] → Execution
                                                                         ↑                         ↑            ↑
                                                                    compile-time frozen          UI review    Runtime authority
```

### 2.3 Shared Properties

Both Interactive and Runtime Skills:
- Are registered in the Skill Hub
- Can be opened from Skill Center
- Have input schema, output schema, and AI interaction
- Are UI-only until they cross the Runtime boundary
- Opening a Skill is NOT Runtime execution

**Key distinction:**
- Interactive Skills stop at the AI response boundary
- Runtime Skills cross into the RuntimePlan protocol and require execution confirmation

---

## 3. Runtime Authority Definition

### 3.1 Authority Scope

| Authority | Owner | Bypassable? |
|-----------|-------|-------------|
| Filesystem mutations (create/modify/delete files) | Runtime only | Never |
| Subprocess spawning | Runtime only | Never |
| Dependency installation | Runtime only | Never |
| Script execution | Runtime only | Never |
| System file operations | Runtime only | Never |
| Sandbox management | Runtime only | Never |
| Audit logging | Runtime only | Never |
| Execution summaries | Runtime only | Never |
| UI rendering | Renderer only | N/A |
| AI context assembly | Main services → IPC | N/A |
| Skill registration | Database → Main | N/A |
| Input collection | Renderer only | N/A |

### 3.2 Authority Transfer Model

```
[User Intent]
     │
     ▼
[Skill Hub] ──capability definition──▶ [Skill Tab] ──form input──▶ [AI Interaction]
                                                                        │
                                                                  [SafeTaskSpec] (structured intent)
                                                                        │
                                                                  [Runtime Mapper] (compile)
                                                                        │
                                                                  [RuntimePlan] (frozen contract)
                                                                        │
                                                                  [Preview & Confirmation] (UI layer)
                                                                        │
                                                                  [Execution Engine] (Runtime authority)
```

- Authority is NEVER transferred directly.
- Each layer produces a strictly typed protocol artifact.
- The next layer consumes the previous artifact.
- Runtime authority is only invoked at the final step.

### 3.3 Protocol Artifacts

| Artifact | Producer | Consumer | Location |
|----------|----------|----------|----------|
| SafeTaskSpec | AI parser or structured input | Runtime Mapper | `shared/safeTaskSpec.ts` |
| RuntimePlan | Runtime Mapper | Execution Engine (future) | `shared/runtimePlan.ts` |
| Execution Summary | Execution Engine (future) | Renderer (display) | — |

---

## 3.4 Runtime UX Principle: Guided Dependency Recovery

Users should not need to understand `PATH`, environment variables, `pip`/`npm`, or Python/Node internals in order to recover from runtime or dependency problems.

Woden should:
- detect
- explain
- guide
- verify
- recover

Expected guided flow:
- Precheck detects reality.
- Requirement UI explains missing capabilities.
- Install Confirmation requests approval.
- Install Runtime performs installation.

Additional rules:
- Users may install tools manually in any folder.
- Woden should re-check after manual installation.
- Woden should support automatic detection, common install paths, and future manual path selection.
- Domestic network environments require mirror/source configuration support.
- Local Runtime should remain usable even when AI/cloud provider access is unavailable.

This is a Runtime UX principle only.
It does not change the Runtime execution authority model: Runtime remains the sole execution authority.

---

## 4. Protocol-Only Guarantees (Shared Layer)

### 4.1 Rules

The `shared/` layer is the protocol layer. It must remain:

1. **Pure** — no side effects, no I/O, no system calls
2. **Deterministic** — same input always produces same output
3. **Framework-agnostic** — importable from both main and renderer
4. **Execution-free** — no execution logic, no process spawning, no filesystem access
5. **Authority-agnostic** — no knowledge of who is calling or with what authority

### 4.2 Banned Imports in Shared

```
✗ fs, path, os, child_process
✗ electron, better-sqlite3, sql.js
✗ react, framer-motion, lucide-react
✗ any main/ or renderer/ module
```

### 4.3 Allowed Content

```
✓ TypeScript type definitions and interfaces
✓ Pure functions (no side effects)
✓ Validation and normalization logic
✓ Deterministic transformation functions
✓ Type guards and assertion functions
✓ Enum and constant definitions
```

---

## 5. Workspace Reference Model

### 5.1 Definitions

- **Workspace Reference** — a binding between a Workspace card and a Skill definition
- **Workspace Launcher Binding** — a card-level pointer that describes "this card opens Skill X"
- **引用到工作区** (Chinese term) — the UI action of creating a Workspace reference

### 5.2 Semantics

- A Workspace card referencing a Skill is a **launcher**, not an execution command.
- Clicking a Workspace card opens the Skill context (tab/workspace).
- The Skill context does NOT have implicit Runtime authority.
- Runtime Skills opened from Workspace still require explicit execution confirmation.

### 5.3 Future-Safe Wording

| Term | Usage | Category |
|------|-------|----------|
| "引用到工作区" | UI label for creating a reference | UI string |
| "Workspace reference" | Protocol/API term | Architecture term |
| "Workspace launcher binding" | Precise architecture term | Architecture term |

### 5.4 Non-Execution Guarantee

```
Workspace Card click
  → Skill.launch()          // UI context only
  → Skill workspace opens   // Form + AI interaction
  → User interacts          // No Runtime authority yet
  → [Only if Runtime Skill] → SafeTaskSpec → RuntimePlan → Preview → Confirmation → Execution
```

The user's first interaction after opening a Skill from a Workspace card does NOT cross the Runtime boundary. Only explicit execution actions (preview → confirm) invoke Runtime authority.

---

## 6. Guardrail Types (Optional — Protocol-Level)

The following type guard is provided as a lightweight protocol check.
It does not affect Runtime behavior — it is a compile-time/documentation guard.

```typescript
// In shared/runtimeBoundaries.ts (see file)
```

---

## 7. Boundary Invariant Rules (Summary)

| # | Rule | Violation Risk |
|---|------|----------------|
| 1 | Renderer must not import `fs`, `path`, `child_process`, `electron` | Filesystem bypass |
| 2 | Renderer must not import `database/` modules | Data layer bypass |
| 3 | Renderer must not import `main/` or `preload/` modules | Process boundary bypass |
| 4 | Shared must remain pure — no I/O, no side effects | Protocol contamination |
| 5 | RuntimePlan is the sole execution contract | Execution bypass |
| 6 | Opening a Skill ≠ Runtime execution | False authority assumption |
| 7 | Workspace references ≠ execution authority | False authority assumption |
| 8 | Runtime authority cannot be delegated to other layers | Authority leak |
| 9 | Interactive Skills must not reach Runtime boundary | Scope creep |
| 10 | Runtime Skills must go through full SafeTaskSpec → RuntimePlan → Preview → Confirm | Skip confirmation |

---

## 8. Related Documentation

| Document | Purpose |
|----------|---------|
| `ARCHITECTURE.md` | Full directory boundaries, IPC rules, dependency direction |
| `shared/runtimePlan.ts` | RuntimePlan schema — the deterministic execution contract |
| `shared/runtimeMapper.ts` | Runtime Mapper — compiles SafeTaskSpec → RuntimePlan |
| `shared/safeTaskSpec.ts` | SafeTaskSpec schema — structured execution intent |
| `shared/runtimeBoundaries.ts` | Lightweight protocol guard types (optional) |
| `shared/types.ts` | `WorkspaceApi` interface — the IPC API surface |
