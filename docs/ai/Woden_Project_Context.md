# Woden Project Context

## 📌 Project Identity

- **Name**: Woden
- **Type**: Electron Desktop Application
- **Tech Stack**: Electron + React + TypeScript + SQLite
- **Repository**: `git@github.com:panpan631/woden.git`

## Canonical Owner Docs

- `docs/ai/CURRENT_TASK.md` — current phase, active implementation, blockers, and immediate priorities
- `docs/ai/runtime/Woden_Runtime_Status.md` — runtime current status and Runtime Kernel milestone state
- `docs/ai/Woden_Runtime_Roadmap_v2.md` — long-term runtime roadmap and future protocol sequencing
- `docs/architecture/ARCHITECTURE.md` — detailed architecture boundaries and directory rules
- `docs/ai/Woden_Development_Rules.md` — development rules, do/do-not rules, and execution discipline
- `docs/ai/WODEN_PRODUCT_VISION.md` — long-term product positioning and differentiation

## 🏗️ Architecture

This document keeps only the high-level architecture orientation needed by a new AI window.
Detailed boundary rules and historical architecture audit material are owned by `docs/architecture/ARCHITECTURE.md`.

```
renderer/          React UI (Vite + Tailwind)
  ↓ IPC
preload/index.ts   Bridge (contextBridge.exposeInMainWorld)
  ↓ IPC
main/ipc/          IPC Handlers (thin, 1-5 lines each)
  ↓
main/services/     Business Logic (skillExecutor, vaultIndexer, etc.)
  ↓
database/          SQLite Repositories
```

### Strict Layering

- `renderer → preload → main/ipc → main/services → database`
- Renderer must NOT access database directly
- All AI calls must go through `AIClient` in `main/services/ai/`
- IPC handlers must remain thin (1-5 lines, delegate to services)

## 📂 Key Directories

| Directory | Purpose |
|---|---|
| `main/` | Electron main process: IPC handlers, services, platform adapters |
| `main/ipc/` | IPC handler registration and implementation |
| `main/services/` | Business logic: skill execution, vault indexing, AI client, backup |
| `main/platform/` | OS-specific adapters (Windows, macOS, Linux) |
| `preload/` | contextBridge API exposure to renderer |
| `renderer/` | React UI: pages, components, hooks |
| `renderer/components/skills/` | Skill Hub components |
| `renderer/components/vault/` | Knowledge Vault components |
| `shared/` | TypeScript types, AI helpers, skill definitions shared across processes |
| `shared/skills/builtins/` | Built-in skill definitions |
| `database/` | SQLite repository layer (better-sqlite3) |
| `tests/` | Vitest test suite |

## 🔌 IPC / Preload Chain

```
Renderer calls:  window.workspace.skills.execute()
                    ↓
Preload exposes: contextBridge → ipcRenderer.invoke('skill:execute')
                    ↓
Main handles:    ipcMain.handle('skill:execute', handler)
                    ↓
Service calls:   skillExecutor.execute() → aiClient.chat()
                    ↓
Returns:         SkillExecuteResult → preload → renderer
```

## 🧩 Official Skill Registry

### Source of Truth
`shared/skills/builtins/index.ts` is the **single canonical source of truth** for all official skill definitions.

### Registry Structure
```
shared/skills/builtins/
  index.ts              ← Central registry
  pmThinkingHub.ts      ← 产品思考框架
  ...<futureSkill>.ts   ← Future official skills
```

### Adding an Official Skill
1. Create file in `shared/skills/builtins/`
2. Export a `HubSkillDefinition` as default
3. Add to `builtInSkills` array in `index.ts`

### Registry Consumers
- Skill Center UI, IPC handlers, Skill execution engine

### Not the Source of Truth
- Database (may store user/custom state later, not authoritative)
- Renderer-local caches

### Vault Rules
- Note content limit: **500KB**
- File uploads NOT blocked by note limit
- File extracted text follows `fileParser` rules
- UI preview is display-only

### Security Baseline
- `webSecurity` enabled
- Deeper IPC/path/sandbox hardening deferred

## Woden Runtime Philosophy

- Woden is a Local AI Runtime, Safe Runtime Protocol System, and human-confirmed execution platform.
- Woden is not a generic chatbot, autonomous agent, or invisible automation system.
- The runtime must not trust AI by default.
- Assume AI can be wrong, prompts can drift, runtime checks can fail, and classifications can be misjudged.
- Therefore Woden must rely on layered protocol boundaries and cross-checking instead of AI freedom.
- SafeTaskSpec is the core runtime protocol boundary.
- Prompt is not the core. SafeTaskSpec is the core.
- The intended flow is: User Goal -> SafeTaskSpec -> Runtime Plan -> Execution.
- Do not regress to: User Goal -> Prompt -> AI freely writes and executes.
- Task Graph must not be implemented yet because it is a Runtime Orchestrator layer.
- Most important principle:
  Woden's goal is not to make AI more free.
  Woden's goal is that even when AI makes mistakes, the runtime does not lose control.

## 🧩 Stable Runtime Kernel Layers

At a stable concept level, the Runtime Kernel is the protocol layer between AI output and any future execution layer.
Its core concepts are:
- SafeTaskSpec
- SafeTaskSpec Parser
- SafeTaskSpec Normalizer
- Runtime Mapper
- RuntimePlan

Detailed runtime milestone state, wiring status, and protocol maturity are owned by `docs/ai/runtime/Woden_Runtime_Status.md`.

## 📝 Phase Conventions

Each phase must include:
1. Phase goal description
2. Explicit Do Not Modify list
3. MVP scope (in-scope vs out-of-scope)
4. Functional requirements
5. Architecture requirements
6. UI requirements (if applicable)
7. Error handling requirements
8. Codebase hardening rules
9. Test file rules
10. Acceptance criteria
11. Required completion report format
