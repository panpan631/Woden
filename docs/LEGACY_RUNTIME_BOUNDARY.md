# Legacy Runtime Boundary

> Defines which runtime paths are the new mainline, which are legacy, and which are disabled/dangerous.

---

## 1. Woden Runtime Authority Rule

The following authority constraints are permanent architecture rules:

- **AI has no execution authority.** The AI output channel (model response) must never be treated as an executable command stream.
- **Renderer has no execution authority.** The UI process must never directly invoke script execution, shell commands, or runtime evaluation.
- **Skill JSON has no execution authority.** Skill definitions are static configuration — they declare parameters, patterns, and constraints, but the JSON itself is never executable code.
- **`main/runtime` is the only future Runtime authority boundary.** All execution must pass through the structured Runtime Plan + Executor Registry pipeline in `main/runtime/`.
- **`runtimePattern` is an official executor ID, not executable code.** A runtime pattern value matches a registered executor by identifier — it is never interpreted as a script, command, or dynamic evaluation.

---

## 2. New Controlled Runtime Mainline

```
main/ipc/runtimeHandlers.ts
main/runtime/runtimePlanBuilder.ts
main/runtime/runtimeEngine.ts
main/runtime/registry/runtimeExecutorRegistry.ts
main/runtime/executors/*
main/runtime/types/*
```

This is the **only** path where new Runtime work should be added. All new execution capabilities MUST be implemented as executors registered in `main/runtime/executors/` and routed through `runtimePlanBuilder` → `runtimeEngine` → `runtimeExecutorRegistry`. This path enforces structured planning, typed payloads, and explicit executor registration — eliminating ad-hoc execution paths.

---

## 3. Legacy Controlled Runtime Path

```
main/ipc/runtimeControlledExecutionHandler.ts
main/services/runtimeReadOnlyExecutor.ts
main/services/runtimeNewOutputExecutor.ts
shared/controlledRuntimeExecution.ts
```

This path contains controlled-runtime ideas (structured execution, typed requests), but it is **not the future mainline** because it does not use the new `RuntimePlan` + Executor Registry structure defined in `main/runtime/`.

### Status

- **Keep for now.** This code compiles and may be referenced by existing callers.
- **Do not delete yet.** Callers must be migrated first.
- **Migrate one executor at a time** into `main/runtime/executors/`. After migration, remove or archive the legacy path.

---

## 4. Disabled Legacy Script Execution Path

```
main/ipc/skillExecutionHandlers.ts
preload/index.ts legacy executeScript API
shared/types.ts legacy executeScript declaration
```

**Legacy arbitrary script execution is disabled.** This path must never be re-enabled. It must not become a fallback path if the new runtime encounters a gap. The architecture does not support arbitrary script execution — all runtime operations go through typed, registered executors with validated plans.

---

## 5. Migration Order

Recommended sequence for migrating from legacy paths to the new Controlled Runtime Mainline:

1. **Keep current runtime code stable.** Do not refactor working parts of the runtime while migrating.
2. **Migrate environment check behavior into `EnvironmentCheckExecutor`.** Move environment validation logic from legacy services into a dedicated executor.
3. **Migrate markdown-to-word behavior into `MarkdownToWordExecutor`.** Port the document conversion logic into the executor pattern.
4. **Route UI only to `runtime:executeControlledRuntime`.** Ensure the renderer sends all runtime requests through the single controlled IPC channel.
5. **Remove or archive legacy controlled runtime path** only after migration is verified and no remaining callers reference the old handlers.

---

## 6. Forbidden Changes

The following changes must never be introduced into the codebase:

- **Do not add a shell executor.** There is no `ShellExecutor` in the executor registry — shell access is not part of the runtime architecture.
- **Do not add an arbitrary Python executor.** The runtime does not support ad-hoc language runtimes.
- **Do not use `child_process` in `main/runtime`.** Process spawning is outside the runtime authority boundary.
- **Do not allow Skill JSON to carry script/code.** Skill definitions are configuration-only; executable content is not permitted.
- **Do not connect the renderer directly to legacy script execution.** The UI must never bypass the controlled runtime pipeline.
- **Do not install dependencies automatically.** Dependency installation requires explicit user confirmation.
- **Do not overwrite or delete files in Controlled Execution v0.** The legacy path should remain in place until migration is fully verified.

---

## 7. Current Status

- ✅ Runtime registry exists (`main/runtime/registry/runtimeExecutorRegistry.ts`)
- ✅ RuntimePlan builder exists (`main/runtime/runtimePlanBuilder.ts`)
- ✅ Controlled runtime IPC exists (`main/ipc/runtimeHandlers.ts`)
- ❌ UI is not fully connected yet (renderer does not exclusively use `runtime:executeControlledRuntime`)
- ⚠️ Legacy controlled runtime path still exists (see Section 3)
- ⚠️ Legacy script execution path is disabled but still present for compatibility (see Section 4)