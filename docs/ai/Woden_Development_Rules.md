# Woden Development Rules

## 📋 Prompt Structure Rules

1. **Task isolation** — Only one actionable goal per prompt phase. Multi-goal prompts must be decomposed before execution.
2. **Context anchoring** — Every prompt must reference the relevant phase tag (e.g. `v9-skill-hub-v1`, `v9-vault-skill-integration`) and the current baseline test count.
3. **Output format** — Prompts must define their expected output: code changes, docs, test results, or completion report. Ambiguous output formats are rejected.
4. **Source-first** — Prompts must direct the agent to inspect `main/`, `preload/`, `renderer/`, `shared/`, `tests/`, and `PRODUCT.md` before broad searches. Treat `dist/`, `dist-electron/`, `release/`, `node_modules/` as out-of-context.
5. **Scope locking** — Prompts must explicitly list Do Not Modify sections. The agent must reject work outside scope.
6. **Test baseline anchoring** — Every prompt must state the current test baseline. The agent must not accept a lower test count without explicit justification.

## 🤖 Model Usage Strategy

1. **Plan Mode first** — Use PLAN MODE to review architecture and produce a concrete plan before any code modifications. Never jump directly to implementation.
2. **Iterative execution** — Execute one tool at a time, wait for confirmation, then proceed. Never batch multiple changes without intermediate validation.
3. **Verification-first** — After every code change, run the narrowest relevant test first, then broad verification (`npx vitest run`, `npx tsc --noEmit`).
4. **Text-only mode** — The current OpenAI-compatible endpoint may not support image_url inputs. Use text-only context and source-code inspection. Do not request or reference images.
5. **No social filler** — Agent responses must be direct and technical. No "Great!", "Sure!", "Of course!" prefixes.
6. **Tool discipline** — Prefer `replace_in_file` for targeted edits. Use `write_to_file` only for new files or complete rewrites. Stack multiple SEARCH/REPLACE blocks in a single `replace_in_file` call when possible.

## 🔴 TEXT-ONLY MODE Rules

1. **Do not use screenshots** — Never use `browser_action` screenshots as proof. Describe UI states textually.
2. **Do not attach images** — Never use `image_url` message parts. Agents should not reference uploaded images.
3. **Describe, don't show** — UI verification must be text-only. Describe the rendered state, button labels, and content instead of capturing screenshots.
4. **Compatibility** — Assume the current API endpoint may reject image inputs. All agent-instruction prompts and phase specs must be image-free.

## 🛡️ Hardening Safety Rule

After completing any feature work, the agent MUST run the Hardening Checklist:

1. **File size limits**:
   - UI components ≤ 400 lines → split if exceeded
   - Services ≤ 300 lines → split if exceeded
   - IPC files ≤ 500 lines → split if exceeded
2. **Dead code removal** — Remove old code if a new implementation replaces it. No deprecated interfaces, no placeholder code, no duplicate old-and-new paths.
3. **Cleanup scope** — Limit cleanup to files touched in the current phase. Do not start unrelated large refactors.
4. **Post-split verification** — Verify no circular imports, all exports explicitly used, no orphaned modules, tests still pass.
5. **Test count guard** — Test count must stay the same or increase. Any decrease requires listing removed tests with justification and coverage impact analysis.

## 📊 Codebase Hardening Backlog

| Issue | Severity | Status |
|---|---|---|
| `SkillFormRenderer.tsx` — 600+ lines, should be split (Header, ModePicker, ChapterView) | Medium | Deferred |
| `SkillsPage.tsx` — 300+ lines of callback logic | Low | Monitor |
| `main/index.ts` — Growing IPC registration surface | Low | Monitor |
| `GenericSkillForm.tsx` — Dynamic form generation can be extracted to a hook | Low | Backlog |

## 🧩 Official Skill Registry Rules

1. **Single source of truth** — `shared/skills/builtins/index.ts` is the canonical registry for all official skill definitions. All consumers (Skill Center UI, IPC handlers, execution engine) must read from this registry.
2. **Database is NOT authoritative** — The database may store user/custom state later, but it is NOT the source of truth for official skill definitions.
3. **Adding an official skill** — Create a new file in `shared/skills/builtins/`, export a `HubSkillDefinition` as default, then register it in the `builtInSkills` array in `index.ts`. No other steps required.
4. **One skill per file** — Each official skill lives in its own file under `shared/skills/builtins/`.
5. **Do NOT build Store/upload/share/user Skill creation yet** — These features are deferred to v2.0. Do not implement Skill marketplace, .wdskill import/export, user-created skills, or peer-to-peer skill sharing.
6. **Remote official skill updates come later** — Local official skills are the current priority. Remote updates are a future concern.
7. **Audit before implementation** — Before any skill-related work, read `docs/ai/` files first and verify against the official Skill registry in `shared/skills/builtins/index.ts`.

### Current Official Skills
| Skill | File |
|-------|------|
| 产品思考框架 | `pmThinkingHub.ts` |

### Vault Rules
- Note content limit: **500KB**
- File uploads NOT blocked by note limit
- File extracted text follows `fileParser` rules
- UI preview is display-only (5k preview truncation is presentation-layer)

### Security Baseline
- `webSecurity` enabled
- Deeper IPC/path/sandbox hardening deferred

## 🔖 Phase Status

- **v9-skill-hub-v1**: ✅ Complete — 5 built-in skills, dynamic forms, Skill Hub UI
- **v9-vault-skill-integration**: ✅ Complete — Vault context injection, save-to-vault, 602/602 tests
- **Official Skill Registry & Skill Center Stabilization**: ✅ Complete — `shared/skills/builtins/index.ts` as canonical source of truth; clean launcher surface; wide horizontal cards; whole-card click; no category/filter UI

## 📝 Historical Lessons

1. **Do not edit main/index.ts without inspecting main/ipc.ts first** — IPC registration happens in `main/ipc.ts`, not `main/index.ts`. Confusing the two causes silent IPC registration failures.

2. **Always run `git diff` after modifications** — Untracked formatting changes (prettier, ESLint autofix) can obscure real diffs. Review diff before committing.

3. **Vault repository access must go through IPC** — Renderer cannot import `vaultRepository.ts` directly. The layering is: renderer → preload → IPC handler → repository.

4. **Skill execution must go through the single pipeline** — `skillExecutor.ts` → `AIClient`. Do not create side-channel AI calls in renderer or preload.

5. **Flaky tests in parallel CI** — Dynamic `import()` chains in Electron mock tests may exceed default 5s timeout. Add explicit `timeout` parameter (e.g., 15000ms) to tests that import full entry points.

6. **Prefer targeted `search_files` over whole-project scans** — Summarize findings before loading more context. This prevents context window exhaustion.

## Module Boundary Rules

These rules define the current architectural boundaries of Woden.

They are intended to guide:
- new development
- hardening work
- safe refactors
- future architecture cleanup

These rules reflect the CURRENT codebase state, not an idealized greenfield architecture.

Legacy code may temporarily violate some rules during the transition period.
New code must follow these rules unless a documented exception exists.

---

### 1. Directory Responsibilities

#### renderer/

Purpose:
- UI rendering
- local UI state
- interaction orchestration
- view-specific formatting
- presentation-only helper logic

Allowed:
- React components
- feature-local hooks
- view models
- render helpers
- UI-only utilities

Not allowed:
- direct database access
- direct SQL
- Node.js APIs
- filesystem access
- Electron main-process APIs
- business persistence logic

Renderer communicates only through:
- preload APIs
- shared types/contracts

---

#### preload/

Purpose:
- contextBridge boundary layer
- expose safe APIs to renderer

Rules:
- thin delegation only
- no business logic
- no persistence logic
- no orchestration logic

Preload is an API surface, not a service layer.

---

#### main/

Purpose:
- application orchestration
- Electron lifecycle
- IPC registration
- runtime coordination
- service composition

Allowed:
- IPC handlers
- service initialization
- runtime orchestration
- OS integration
- application lifecycle management

Not allowed:
- renderer imports
- UI logic
- React code

---

#### main/ipc/

Purpose:
- IPC boundary layer between renderer and main

Rules:
- handlers should remain thin
- no embedded business logic
- no large orchestration blocks
- delegate to repositories/services

Current transitional allowance:
- main/ipc may directly call database repositories
- this is currently accepted in Woden
- future service-layer normalization may reduce this coupling

---

#### main/services/

Purpose:
- reusable business logic
- AI orchestration
- external integrations
- shared runtime operations

Allowed:
- provider abstractions
- runtime coordination
- shared execution logic
- reusable workflows

Not allowed:
- renderer imports
- React/UI code

---

#### database/

Purpose:
- SQLite persistence
- schema management
- migrations
- repository APIs
- persistence orchestration

Rules:
- SQL remains inside database/
- repositories own persistence semantics
- repositories expose stable public APIs

Allowed:
- helper modules
- schema helpers
- migration helpers
- mapper helpers
- usage aggregation helpers

Not allowed:
- renderer imports
- React/UI types
- Electron UI dependencies

---

#### shared/

Purpose:
- cross-process contracts
- framework-agnostic types
- validation
- AI-neutral utilities

Allowed:
- shared types
- DTOs
- validation helpers
- provider-neutral interfaces

Not allowed:
- renderer-only view models
- Electron imports
- database runtime state
- React imports

shared/ must remain safe to import from:
- renderer
- preload
- main
- database

---

### 2. Import Direction Rules

Preferred dependency direction:

```text
renderer
  ↓
preload
  ↓
main/ipc
  ↓
main/services
  ↓
database
```

Allowed imports:

```text
renderer → shared
renderer → preload API only
preload → shared
main → database
main/ipc → database (transitional allowance)
main/services → database
database → shared
```

Forbidden imports:

```text
database → renderer
database → preload
shared → renderer
shared → Electron runtime
renderer → database
renderer → main
```

#### Transitional Import Exceptions

Current Woden codebase contains some transitional structures.

Temporarily allowed:
- main/ipc directly importing repositories
- orchestration-heavy repository files
- oversized orchestration components

These are accepted during Phase Codebase Hardening.

New code should avoid expanding these patterns.

---

### 3. Helper Module Rules

Helper modules exist to reduce file size and isolate pure logic.

Allowed helper module categories:
- types
- mappers
- schema helpers
- runtime helpers
- formatting helpers
- usage aggregation helpers
- backup helpers

Helper modules should:
- accept narrow parameters only
- avoid hidden shared state
- remain dependency-light
- avoid importing orchestrator classes

Preferred:

```text
helper(db, persist, query)
```

Avoid:

```text
helper(repositoryInstance)
```

Helper modules must NOT:
- import renderer
- import React
- import orchestrator/root classes
- create new runtime hierarchies unnecessarily

---

### 4. Type Ownership Rules

#### shared/types.ts

Use for:
- IPC contracts
- database-neutral entities
- cross-process DTOs
- provider-neutral interfaces

Examples:
- AIConversation
- AIConversationMessage
- AIProvider
- Workspace DTOs

#### Feature-local types

Use local feature type files for:
- renderer-only view models
- temporary UI state structures
- database row shapes
- formatting-only structures

Examples:
- Attachment
- ConversationListItem
- SQL row types
- export menu view models

Do NOT move renderer-only or database-only types into shared/types.ts unless they are truly cross-process contracts.

---

### 5. Public API Stability Rule

Repository and IPC public APIs are considered stable contracts.

During hardening/refactors:
- public method names must remain stable
- method signatures must remain stable
- IPC channel names must remain stable
- return semantics must remain stable

Internal implementation may move to helper modules if:
- public contracts remain unchanged
- call order remains unchanged
- persistence semantics remain unchanged

Preferred pattern during hardening:

```text
public method
  → delegates to helper implementation
```

instead of:
- renaming APIs
- changing call semantics
- introducing replacement APIs

---

### 6. One Orchestrator Per Feature Rule

Each major feature should have one primary orchestration root.

Examples:
- AIWorkspaceWindow.tsx
- AIConversationRepository
- AIClient

The orchestrator:
- owns shared state
- coordinates side effects
- manages lifecycle ordering
- controls persistence timing

Sub-components/helpers:
- should remain dependency-light
- should avoid duplicating orchestration state
- should avoid creating parallel state graphs

During hardening:
- prefer extracting pure helpers and UI containers first
- avoid premature hook fragmentation
- avoid splitting orchestration timing across modules

---

### 7. Transitional Exception Rule

Some current Woden files exceed ideal architecture limits.

Examples:
- orchestration-root UI files
- repository files with implicit transaction boundaries
- legacy IPC coupling

These files may temporarily exceed:
- file size targets
- layering goals
- orchestration complexity limits

A transitional exception is acceptable when:
- splitting would introduce lifecycle risk
- transaction ordering could break
- state synchronization could regress
- the current phase is hardening rather than redesign

Requirements for exception files:
- document remaining technical debt
- define future extraction targets
- avoid uncontrolled growth
- avoid adding unrelated responsibilities

Hardening should improve safety first, not enforce arbitrary metrics at the cost of stability.

---

### 8. Enforcement Rule

Current enforcement is partially manual.

Current enforcement mechanisms:
- architecture review
- Codex audit reports
- Cline implementation review
- TypeScript compile checks
- Vitest baseline checks
- circular dependency review during hardening

Current required validations after structural changes:

```bash
npx tsc -p tsconfig.node.json --noEmit
npx tsc -p tsconfig.json --noEmit
npx vitest run
```

Future enforcement plan:
- dependency direction linting
- circular import detection
- repository boundary validation
- renderer/database import blocking
- automated oversized-file reporting
- IPC contract validation

Enforcement policy:
- new code must follow rules
- legacy code receives phased cleanup
- hardening work should move code closer to compliance
- architectural safety is prioritized over cosmetic compliance