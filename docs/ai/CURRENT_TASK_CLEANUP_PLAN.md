# CURRENT_TASK Cleanup Plan

## Purpose

This plan prepares a future cleanup of `docs/ai/CURRENT_TASK.md` without modifying it yet.

The goal is to reduce responsibility overlap and align `CURRENT_TASK.md` with its intended long-term role:

- current phase
- current active task
- current blockers
- immediate next step
- active validation baseline
- current "do not do yet" list

This file is planning only.
It does not move, delete, trim, or rewrite `CURRENT_TASK.md` yet.

---

## Source Documents Reviewed

- `docs/ai/CURRENT_TASK.md`
- `docs/ai/ACTIVE_DOCS_DEDUP_AUDIT.md`
- `docs/ai/DOCUMENTATION_OWNER_MATRIX.md`
- `docs/ai/Woden_Runtime_Roadmap_v2.md`
- `docs/ai/runtime/Woden_Runtime_Status.md`
- `docs/ai/Woden_Project_Context.md`

---

## 1. Sections That Should Remain In CURRENT_TASK.md

The following content should remain because it is directly tied to current execution:

### Keep

- `# Current Active Phase`
  - this is the canonical current-phase anchor

- `## Current Test Baseline`
  - current validation baseline belongs here

- immediate current-phase guardrails
  - current "do not do yet" rules that affect the present phase

- a short current-phase summary of what is stable vs blocked
  - only if tightly scoped to active work

- immediate next priorities
  - only near-term, execution-relevant items

---

## 2. Sections That Should Be Trimmed

These sections are currently too broad or too detailed for `CURRENT_TASK.md`:

### Trim Heavily

- `## Completed Phases`
  - should become a short one-line context reference at most
  - full historical phase detail does not belong here

- `## Engineering Health Check (2026-05-23)`
  - useful historically, but too detailed for an active task tracker
  - should be reduced to only currently blocking hardening rules if still relevant

- `## Official Skill Registry & Skill Center Status (Completed)`
  - mostly historical and stable-ownership material
  - not current-task content

- `## UI-Polish Status (Completed)`
  - historical completion record
  - not active-task content

- `## 当前 Knowledge Vault 架构位`
  - should be reduced to only currently blocking limitations relevant to the active phase

- `## Deferred from Earlier Phases (still open)`
  - broad backlog list is too large for current-task ownership

- `## Known Technical Debt (Accepted)`
  - too broad unless a debt item is blocking the current phase

---

## 3. Sections That Should Move By Reference

These sections should no longer be fully owned inside `CURRENT_TASK.md`.
They should be replaced later by short references to their owner documents.

### Move by reference to `docs/ai/runtime/Woden_Runtime_Status.md`

- `## Runtime Mapper v0 — Completed`
- `### Stable Runtime Kernel Layers`
- `### Protocol Design Properties`
- `### Runtime Kernel Layer Dependency Graph`

Reason:
- this is runtime current-state ownership, not current-task ownership

### Move by reference to `docs/ai/Woden_Runtime_Roadmap_v2.md`

- `## Productization Order`
- medium-term sequencing after the current phase
- future capability ordering beyond immediate next step

Reason:
- this is long-term runtime/product sequencing, not current active work

### Move by reference to `docs/ai/archive/`

- `## Completed AI-Chat-Enhanced Sprints (historical)`
- detailed sprint-by-sprint completion notes
- older completed phase narrative

Reason:
- this is historical completion content and should become archive/reference material

### Move by reference to `docs/ai/Woden_Project_Context.md`

- stable Knowledge Vault architecture stance
- stable official skill registry ownership rules
- stable security baseline references

Reason:
- these are stable project context items, not current-task ownership

---

## 4. Duplicated Runtime Status Content

The following runtime-status content is duplicated between `CURRENT_TASK.md` and runtime owner docs:

- Runtime Mapper v0 completion
- SafeTaskSpec / Parser / Normalizer / Runtime Mapper / RuntimePlan stable-layer table
- RuntimePlan as deterministic protocol compiler output
- execution must consume RuntimePlan only
- repair policy placeholder-only
- runtime not yet wired to UI / IPC / execution
- Runtime Kernel dependency graph

Primary overlap targets:
- `docs/ai/runtime/Woden_Runtime_Status.md`
- `docs/ai/Woden_Project_Context.md`

Risk:
- if runtime state changes, `CURRENT_TASK.md` will drift and become a second status owner

---

## 5. Duplicated Roadmap Content

The following roadmap content in `CURRENT_TASK.md` overlaps with `docs/ai/Woden_Runtime_Roadmap_v2.md`:

- post-current-phase sequencing
- future productization order
- references to Skill-Validator / Skill-3 / Store / MCP / release-prep ordering
- future capability progression beyond the immediate phase

Risk:
- `CURRENT_TASK.md` starts behaving like a roadmap
- `Woden_Runtime_Roadmap_v2.md` loses clear ownership of long-term sequence

---

## 6. Old Historical Sprint Content

The following content is historical and should not remain as active-task ownership:

- `## Completed AI-Chat-Enhanced Sprints (historical)`
  - Sprint 1 - File Upload Enhancement
  - Sprint 2 - Slash Commands + Conversation Search
  - Sprint 3 - Message Bookmark / Pin
  - Sprint 4 - Block-based AI Output
  - Sprint 5 - Skill Candidate fallback flow

- `## UI-Polish Status (Completed)`

- `## Official Skill Registry & Skill Center Status (Completed)`

These are valuable records, but they should become references or archive material, not active task instructions.

---

## 7. Proposed Lean Structure For CURRENT_TASK.md

Recommended future structure:

```text
# Current Active Phase

## Current Phase
- one short paragraph

## Current Active Task
- what is being worked on right now

## Current Blockers
- only current blockers

## Immediate Next Step
- next concrete action or checkpoint

## Active Validation Baseline
- current tests / build / typecheck baseline

## Current Constraints / Do Not Do Yet
- current-phase forbidden actions only

## References
- Runtime current status -> docs/ai/runtime/Woden_Runtime_Status.md
- Runtime long-term roadmap -> docs/ai/Woden_Runtime_Roadmap_v2.md
- Stable project context -> docs/ai/Woden_Project_Context.md
- Historical phase/archive material -> docs/ai/archive/
```

This structure keeps `CURRENT_TASK.md` narrow, execution-oriented, and easy to refresh.

---

## 8. Proposed Section-by-Section Action Map

| Current Section | Proposed Action | Future Owner |
|---|---|---|
| `# Current Active Phase` | Keep | `CURRENT_TASK.md` |
| `## Completed Phases` | Trim to short context or remove from active ownership | archive / status reference |
| `## Current Test Baseline` | Keep | `CURRENT_TASK.md` |
| `## Engineering Health Check` | Trim to current blockers only | mostly archive/reference |
| `## Official Skill Registry & Skill Center Status (Completed)` | Move by reference | `Woden_Project_Context.md` / archive |
| `## UI-Polish Status (Completed)` | Move by reference | archive |
| `## 当前 Knowledge Vault 架构位` | Trim to current blocking limitations only | `CURRENT_TASK.md` + `Woden_Project_Context.md` |
| `## Runtime Mapper v0 — Completed` and runtime subsections | Move by reference | `docs/ai/runtime/Woden_Runtime_Status.md` |
| `## 下一阶段` + immediate priorities | Keep only immediate next step content | `CURRENT_TASK.md` |
| `## Planned Memory Improvements` | Move by reference | `Woden_Runtime_Roadmap_v2.md` |
| `## Completed AI-Chat-Enhanced Sprints (historical)` | Move by reference | archive |
| `## Productization Order` | Move by reference | `Woden_Runtime_Roadmap_v2.md` |
| `## Deferred Notes` | Trim or move by reference | roadmap / archive |
| `## Deferred from Earlier Phases (still open)` | Trim aggressively | backlog elsewhere / archive |
| `## Known Technical Debt (Accepted)` | Keep only if current-phase blocking | otherwise remove from active ownership |
| `## Forbidden` | Keep, but only current-phase prohibitions | `CURRENT_TASK.md` |

---

## 9. Recommended Cleanup Sequence

When the actual cleanup is performed later, the safest order is:

1. preserve current phase and validation baseline
2. preserve current forbidden list
3. replace runtime-status sections with a one-line reference
4. replace roadmap sections with a one-line reference
5. remove historical sprint detail from active ownership
6. reduce backlog/technical-debt sections to current blockers only
7. re-check against `DOCUMENTATION_OWNER_MATRIX.md`

---

## 10. Final Planning Constraint

The cleanup should be conservative:

- no deletion of meaning without a replacement owner
- no silent loss of historical references
- no transfer of roadmap ownership into `CURRENT_TASK.md`
- no transfer of runtime status ownership into `CURRENT_TASK.md`
- `CURRENT_TASK.md` must become the single clear source of current development status only
