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
- **Execution must later consume RuntimePlan only.** No other form (raw spec, AI prompt, parsed JSON) should be used at execution time.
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