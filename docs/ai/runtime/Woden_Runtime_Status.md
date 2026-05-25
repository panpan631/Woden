# Woden Runtime Status

## Runtime Mapper v0 — Completed

Runtime Mapper v0 (`shared/runtimeMapper.ts`) is now stable and complete. It compiles a normalized SafeTaskSpec into a deterministic, deeply frozen RuntimePlan.

## Stable Runtime Kernel Layers

The following Runtime Kernel layers are stable in v0:

| Layer | File | Role |
|---|---|---|
| SafeTaskSpec | `shared/safeTaskSpec.ts` | Core safe-task schema: types, defaults, validation |
| SafeTaskSpec Parser | `shared/safeTaskSpecParser.ts` | AI-generated JSON → SafeTaskSpec conversion with enum/safety validation |
| SafeTaskSpec Normalizer | `shared/safeTaskSpecNormalizer.ts` | Deterministic normalization: trimming, dedup, size limits, safe defaults |
| Runtime Mapper | `shared/runtimeMapper.ts` | Protocol compiler: normalized SafeTaskSpec → frozen RuntimePlan |
| RuntimePlan | `shared/runtimePlan.ts` | Deterministic execution contract: immutable, frozen at compile time |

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

### RuntimePlan Design Properties

- **RuntimePlan is the deterministic protocol compiler output.** It is the single authoritative representation of task execution intent.
- **Execution must later consume RuntimePlan only.** No other form (raw spec, prompt text, parsed JSON, UI state) should be used at execution time.
- **RuntimePlan must not include:** prompt text, AI reasoning, scripts, commands, UI fields, IPC payloads, filesystem metadata, execution results, or timestamps.
- **All RuntimePlan data is deeply frozen** at compile time via `deepFreeze()`. The plan must not be mutated after creation.

## Repair Policy (v0)

The repair policy is **placeholder-only** in v0. The only valid strategy is `"abort"`:
- No retry
- No rollback
- No repair-enabled semantics
- Retry/rollback must not be enabled yet — this is deferred to a future Runtime Kernel phase

## Wiring Status

Runtime Mapper v0 is **not wired** to:
- **UI**: no user interface surfaces connect to the mapper or plan output
- **IPC**: no IPC handlers expose `mapSafeTaskSpecToRuntimePlan` to the renderer
- **Execution**: no execution engine consumes RuntimePlan yet

## Runtime Kernel Layer Boundaries

### In Scope (v0)
- SafeTaskSpec schema and validation
- JSON parsing with markdown fence rejection
- Deterministic normalization
- Plan compilation with invariant checks
- Deep freeze immutability
- Deterministic plan identity (`planId`, `normalizedSpecHash`)
- Checkpoint derivation from risk type
- Permission boundary construction
- Abort-only repair policy placeholder

### Out of Scope (v0)
- UI integration
- IPC handlers for runtime operation
- Execution engine
- Task Graph / Runtime Orchestrator
- Retry / rollback / repair execution
- Audit / replay / rollback infrastructure
- Prompt compilation (handled by `safeTaskSpecPrompt.ts`)

---

## Skill Center Evolution

### Current Phase: Renderer-Only UX

The Skill Center is currently in a **renderer-only UX phase**. This means:

- All UI surfaces (Skill list, Skill form, tabs, search) exist entirely in the renderer process.
- No Runtime execution is initiated from the Skill Center.
- Skills are capability definitions — they describe form fields, prompt templates, and AI interaction patterns.
- Opening a Skill creates a UI context (tab with form), NOT a Runtime execution context.

### Skill ↔ Runtime Boundary

```
Skill Center (renderer)          Runtime (main process)
─────────────────────────        ──────────────────────
Skill Card click
  → Opens Skill Tab ────────────────────────────────── no Runtime involvement
  → User fills form
  → AI interaction
  → Result displayed ───────────────────────────────── no Runtime involvement
  ↓
[Interactive Skill: stops here]

[Runtime Skill: continues] ───→ SafeTaskSpec → RuntimeMapper → RuntimePlan
                                    ↓                        ↓
                               (future)              (future) Preview →
                                                    Confirmation → Execution
```

### Two Skill Types

| Skill Type | Description | Runtime Boundary |
|---|---|---|
| **Interactive Skill** | UI + AI only. Form input, AI output, display results. | Never crosses Runtime boundary. No SafeTaskSpec, no RuntimePlan. |
| **Runtime Skill** | Requires system execution (filesystem, subprocess, etc.). | Crosses into SafeTaskSpec → RuntimePlan → Preview → Confirm → Execute. |

**Both types are registered in the Skill Hub and openable from Skill Center.**
**Opening a Skill does NOT grant Runtime authority — this is a fundamental protocol invariant.**

### Examples

| Type | Examples |
|------|----------|
| Interactive | Product Manager Document Skill, AI analysis Skill, structured generation Skill |
| Runtime | PDF rename, Markdown → Word conversion, batch file processing |

---

## Workspace Runtime Launcher Direction

### Current Phase: No Workspace-to-Skill Referencing in UI

- Workspace cards are launcher surfaces for workspace content (tools, URLs).
- Skill-to-Workspace referencing ("引用到工作区") is **documented as architecture but NOT yet implemented in UI**.
- Future direction: Workspace cards may include a "引用 Skill" action that binds a Skill definition as a launcher node on the card.

### Architecture Model

```
Workspace Card (launcher surface)
  ├── Tool chips (existing — direct execution)
  ├── AI 对话 (existing — opens AI Workspace)
  ├── URLs, descriptions (existing)
  └── [Future] Skill reference card (launcher binding)
         └── "引用到工作区" — creates a WorkspaceSkillReference
                └── Click opens Skill context (tab)
                       └── No auto-execution — explicit user action required
```

### Key Rules (Already Defined in Architecture)

- **Workspace reference ≠ auto execution.** A card binding to a Skill is a launcher pointer, not an execution command.
- **Runtime authority is NOT transferred** through Workspace references.
- A Skill opened from a Workspace card follows the same execution protocol as one opened from Skill Center.
- **Reference model:** `Skill → Workspace reference model` — Workspace card references a Skill as a launcher/action node.

---

## Runtime Authority Clarification

### Sole Authority Principle

**Only Runtime may:**
- Execute scripts
- Mutate filesystem (create, modify, delete files/directories)
- Spawn subprocesses
- Install dependencies
- Run destructive operations
- Manage sandbox execution
- Generate execution summaries
- Consume RuntimePlan (the deterministic execution contract)

**Runtime authority MUST NOT be:**
- Delegated to any other layer
- Bypassed by Renderer or Shared modules
- Accessed through non-RuntimePlan sources
- Exposed to Skill or Workspace layers

### Protocol Chain

```
Skill (capability definition)
  → SafeTaskSpec (structured execution intent)
  → Runtime Mapper (compile)
  → RuntimePlan (frozen contract)
  → [Future] Execution Engine (Runtime authority)
```

### Shared Layer Protocol Guards

The following protocol guards are defined in `shared/runtimeBoundaries.ts`:
- `getLayerAuthority(layer)` — maps each layer to its execution authority level
- `classifySkillExecutionKind(hasRuntimeBinding)` — classifies Interactive vs Runtime Skill
- `verifyNoExecutionAuthorityFromReference(ref)` — verifies Workspace references don't grant authority
- `ProtocolArtifact<T, L>` — typed protocol artifact with producer/consumer tracking

These guards are **pure type/assertion helpers only** — they do not implement any Runtime execution behavior.

---

## Current Architecture Phase

| Aspect | Phase | Notes |
|--------|-------|-------|
| Skill Center | **Renderer-only UX** | Skill list, form, tabs, search — all renderer-side |
| Runtime Mapper | **v0 complete** | Not wired to UI/execution |
| SafeTaskSpec | **Stable** | Schema, parser, normalizer |
| RuntimePlan | **Stable** | Frozen contract, await execution engine |
| Execution Engine | **Not started** | Future phase |
| Interactive Skill support | **Architecture defined** | UI + AI only, no Runtime needed |
| Runtime Skill support | **Architecture defined** | Requires future execution engine |
| Workspace reference | **Architecture defined** | Not yet implemented in UI |
| Runtime authority guards | **Shared protocol types** | `shared/runtimeBoundaries.ts` |
| Renderer boundary enforcement | **Documented in ARCHITECTURE.md** | Import bans, IPC-only system access |

---

## Related Documentation

| Document | Purpose |
|----------|---------|
| `docs/architecture/runtime-boundaries.md` | Full runtime boundary definitions — Skill, Workspace, Runtime, Renderer |
| `docs/architecture/ARCHITECTURE.md` | Directory boundaries, IPC rules, dependency direction, renderer rules |
| `docs/ui/skill-center-ux.md` | Current Skill Center UX behavior and interaction rules |
| `shared/runtimeBoundaries.ts` | Protocol guard types: layer authority, skill classification, Workspace references |
| `shared/runtimePlan.ts` | RuntimePlan schema — deterministic execution contract |
| `shared/runtimeMapper.ts` | Runtime Mapper — compiles SafeTaskSpec → RuntimePlan |
| `shared/safeTaskSpec.ts` | SafeTaskSpec schema — structured execution intent |
| `tests/runtimeBoundaries.test.ts` | Tests for runtime boundary guards |