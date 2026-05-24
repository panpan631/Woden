# Woden Project Context

## 📌 Project Identity

- **Name**: Woden
- **Type**: Electron Desktop Application
- **Tech Stack**: Electron + React + TypeScript + SQLite
- **Repository**: `git@github.com:panpan631/woden.git`
- **Current Version**: v9-skill-hub-v1
- **Latest Tag**: v9-vault-skill-integration

## 🏗️ Architecture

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

## 📊 Current Baseline

- **Test files**: 51
- **Tests passing**: 703 / 703
- **TypeScript**: Clean compile (both `tsconfig.json` and `tsconfig.node.json`)
- **Build**: `npm run build` passes

## 🔖 Completed Phases

| Phase | Tag | Status |
|---|---|---|
| Skill Hub v1 | v9-skill-hub-v1 | ✅ |
| Vault × Skill Integration | v9-vault-skill-integration | ✅ |
| Codebase Hardening | hardening-v1 | ✅ |
| Official Skill Registry & Skill Center Stabilization | — | ✅ |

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

### Current Official Skills
| Skill | File | Description |
|-------|------|-------------|
| 产品思考框架 | `pmThinkingHub.ts` | PM thinking framework |
| *Future* | — | Local first, remote later, Store deferred |

### Future Direction
1. Local official skills (current)
2. Remote official skill updates (next)
3. Skill Store / upload / share / marketplace (deferred to v2.0)
4. User skill creation (deferred)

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
- Current phase is still Runtime Kernel stabilization.
- Stabilize SafeTaskSpec, Risk, Repair, Approval, Audit, and Runtime Boundary first.
- Next sequence: SafeTaskSpec Normalizer -> Runtime Mapper -> Skill Center AI Entry -> Runtime Plan -> Controlled Repair Loop -> Audit / Replay / Rollback -> Task Graph Runtime.
- Most important principle:
  Woden's goal is not to make AI more free.
  Woden's goal is that even when AI makes mistakes, the runtime does not lose control.

## 🧩 Stable Runtime Kernel Layers

The following Runtime Kernel layers are stable in v0 as of the Runtime Mapper v0 checkpoint:

| Layer | File | Role |
|---|---|---|
| SafeTaskSpec | `shared/safeTaskSpec.ts` | Core safe-task schema: types, defaults, validation |
| SafeTaskSpec Parser | `shared/safeTaskSpecParser.ts` | AI-generated JSON → SafeTaskSpec with enum/safety validation |
| SafeTaskSpec Normalizer | `shared/safeTaskSpecNormalizer.ts` | Deterministic normalization: trimming, dedup, size limits |
| Runtime Mapper | `shared/runtimeMapper.ts` | Protocol compiler: normalized SafeTaskSpec → frozen RuntimePlan |
| RuntimePlan | `shared/runtimePlan.ts` | Deterministic execution contract: immutable, frozen at compile time |

### Runtime Kernel Protocol Properties

- **RuntimePlan is the deterministic protocol compiler output.** Execution must later consume RuntimePlan only.
- **RuntimePlan must not include:** prompt text, AI reasoning, scripts, commands, UI fields, IPC payloads, filesystem metadata, execution results, or timestamps.
- **Repair policy is placeholder-only in v0** (abort-only; no retry/rollback yet).
- **Runtime Mapper v0 is not wired to UI, IPC, or execution yet.**

### Layer Dependency Graph

```
AI Response Text
    ↓
SafeTaskSpec Parser          (parseSafeTaskSpecJson)
    ↓
SafeTaskSpec Normalizer      (normalizeSafeTaskSpec)
    ↓
Runtime Mapper               (mapSafeTaskSpecToRuntimePlan)
    ↓
RuntimePlan                  (deep frozen, immutable)
    ↓
[Future: Execution Layer]    (consumes RuntimePlan only)
```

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