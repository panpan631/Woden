---
# Current Active Phase

Phase 2 — Runtime Safety Preconditions (Runtime Authority Entry)

Runtime authority roadmap supersedes the previous "Memory & Skill Flywheel" direction.
See `docs/ai/runtime/Woden_Runtime_Status.md` for canonical Runtime Kernel status.

## Completed Phases
- Phase Foundation-Hardening — COMPLETE
- Phase UI-Polish — COMPLETE
- Phase Official Skill Registry & Skill Center Stabilization — COMPLETE
- Phase Memory & Skill Flywheel — ARCHIVED (superseded by Runtime authority roadmap)

## Current Test Baseline
- 51 files / 703 tests passing (verified as baseline)
- `npm run build` passes

---

## Runtime Authority Roadmap — Active Architecture Direction

### Permanent Architecture Rules (enforced)

| Rule | Enforcement |
|------|-------------|
| **main = sole execution authority** | All system/shell/fs access only via `main/` |
| **renderer = zero execution authority** | No shell access, no direct fs, no subprocess |
| **AI = zero execution authority** | AI output passes through SafeTaskSpec → RuntimePlan only |

### Forbidden (never to be implemented)
- renderer → shell
- AI → pip install
- Hidden execution
- Silent install
- Unrestricted subprocess
- Plugin marketplace
- Workflow engine
- RAG/vector DB/embeddings

### Required Runtime Chain

```
Requirement Review
  → Install Confirmation
  → Runtime Gate
  → main Runtime boundary
  → Install Runtime
  → Verification
  → Summary
```

### Phase 2 — Runtime Safety Preconditions (Current)
- Runtime Environment Validation
- Requirement Review
- Dependency Install Confirmation
- Sandbox / Isolation baseline

### Phase 3 — Runtime Preview, Confirmation & Traceability
Future — not started.

### Phase 4 — Controlled Runtime Execution v0
Scope: `read_only`, `new_output` only.
NOT allowed: overwrite mutation, delete mutation, unrestricted subprocess, etc.

---

## Current Implementation Status

### Runtime Kernel Layers (Stable — v0 complete)
| Layer | File | Status |
|-------|------|--------|
| SafeTaskSpec | `shared/safeTaskSpec.ts` | Stable |
| SafeTaskSpec Parser | `shared/safeTaskSpecParser.ts` | Stable |
| SafeTaskSpec Normalizer | `shared/safeTaskSpecNormalizer.ts` | Stable |
| Runtime Mapper | `shared/runtimeMapper.ts` | Stable |
| RuntimePlan | `shared/runtimePlan.ts` | Stable |
| Protocol Guards | `shared/runtimeBoundaries.ts` | Stable |

### Runtime Protocol UI — In Progress
Allowed UI scope:
- Runtime protocol UI scaffolding
- Runtime UX scaffolding
- Install progress UI
- Verification status UI
- Retry/recovery UI
- Permission guidance
- Mirror source guidance
- Path/tool discovery guidance

### Runtime Protocol Modules — Stable
| Module | File | Status |
|--------|------|--------|
| Runtime Environment Validation | `shared/runtimeEnvironmentValidation.ts` | Stable |
| Requirement Review | `shared/runtimeRequirementReview.ts` | Stable |
| Runtime Gate | `shared/runtimeGate.ts` | Stable |
| Install Confirmation | `shared/dependencyInstallConfirmation.ts` | Stable |
| Install Runtime | `shared/dependencyInstallRuntime.ts` | Stable |
| Controlled Runtime Execution | `shared/controlledRuntimeExecution.ts` | Stable |
| Runtime Confirmation | `shared/runtimeConfirmation.ts` | Stable |
| Runtime Preview Payload | `shared/runtimePreviewPayload.ts` | Stable |
| Execution Candidate | `shared/runtimeExecutionCandidate.ts` | Stable |
| Runtime Plan Consumption | `shared/runtimePlanConsumption.ts` | Stable |
| Runtime Boundaries | `shared/runtimeBoundaries.ts` | Stable |

---

## Skill Hub Status (Renderer-Only UX — No Runtime Authority)

Skill Center remains renderer-only UX:
- Skill list, form, tabs, search — all renderer-side
- No Runtime execution initiated from Skill Center
- Skills are capability definitions only (form fields, prompt templates, AI interaction)
- Opening a Skill creates UI context (tab + form), NOT a Runtime execution context

### Two Skill Types
| Type | Description | Runtime Boundary |
|------|-------------|-----------------|
| Interactive Skill | UI + AI only | Never crosses Runtime boundary |
| Runtime Skill | Requires system execution | Crosses into SafeTaskSpec → RuntimePlan → Preview → Confirm → Execute (future) |

### Current Renderer/Skill Modifications Status
- All existing renderer/skills modifications are preserved
- No UI state was reset
- No git state changes
- Test deletion guard bug fixed (stale `pm_thinking` protection removed)

---

## Current Priorities

1. **Runtime Environment Validation** — implement validation checks for runtime preconditions
2. **Requirement Review** — implement requirement analysis flow
3. **Dependency Install Confirmation** — implement install confirmation UI
4. **Sandbox/Isolation baseline** — implement isolation constraints
5. Continue Runtime Authority Entry implementation via existing runtime protocol infrastructure

### Do NOT start (out of scope for now)
- Final visual system
- Onboarding polish
- Beginner UX polish
- Branding polish
- Animation system
- Product polish

---

## Phase 2 Implementation Progress

| Task | Status |
|------|--------|
| Runtime Environment Validation implementation | Not started |
| Requirement Review implementation | Not started |
| Dependency Install Confirmation implementation | Not started |
| Sandbox/Isolation baseline | Not started |
| Runtime protocol UI scaffolding | Pending |

---

## Known Technical Debt (Accepted)

### Type-only Circular Dependencies
Status: Deferred. Not a blocker.

1. `shared/types.ts` <-> `shared/ai/windowTypes.ts` — type-only
2. `shared/types.ts` <-> `shared/backupTypes.ts` — type-only

### Rule
- Do not attempt to resolve these cycles
- New code must not add AI-window or backup domain types to `shared/types.ts`

---

## Forbidden
- No large redesigns without phase planning
- No navigation rewrites
- No unrelated architecture changes
- No block persistence
- No SkillStep model creation without dedicated phase planning
- Do not build Store / upload / share / user Skill creation
- Do not treat database as source of truth for official skill definitions
- **Audit before implementation** — read AI docs first; verify against Runtime authority rules