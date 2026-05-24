# Documentation Owner Matrix

## Purpose

This file defines a single owner document for each major information type in Woden.

Its purpose is to:

- prevent duplicated project truth
- reduce AI window/context drift
- define one owner document per information type

This is a planning and governance file only.
It does not move, delete, rewrite, or archive any document yet.

---

## Owner Matrix

| Information Type | Owner Document | Allowed References | Must Not Duplicate In | Notes |
|---|---|---|---|---|
| Current task / current phase | `docs/ai/CURRENT_TASK.md` | `docs/ai/START_SESSION_PROMPT.txt`, `docs/ai/Woden_Project_Context.md`, `PROJECT_STATUS.md`, `NEXT_STEPS.md` | `Woden_Runtime_Roadmap_v2.md`, `WODEN_PRODUCT_VISION.md`, historical phase specs | Canonical source for what is being worked on now. |
| Runtime long-term roadmap | `docs/ai/Woden_Runtime_Roadmap_v2.md` | `docs/ai/Woden_Project_Context.md`, `docs/ai/START_SESSION_PROMPT.txt`, `NEXT_STEPS.md` | `CURRENT_TASK.md`, `PROJECT_STATUS.md`, `Woden_Runtime_Status.md` | Must describe long-term runtime sequence, not daily execution status. |
| Runtime current status | `Woden_Runtime_Status.md` | `docs/ai/Woden_Project_Context.md`, `docs/ai/START_SESSION_PROMPT.txt`, `CURRENT_TASK.md` | `Woden_Runtime_Roadmap_v2.md`, `PRODUCT.md`, historical phase specs | Current owner for now; later move under `docs/ai/runtime/`. |
| Project context for new AI windows | `docs/ai/Woden_Project_Context.md` | `docs/ai/START_SESSION_PROMPT.txt` | `CURRENT_TASK.md`, `Woden_Runtime_Roadmap_v2.md`, `PRODUCT.md` | Should provide stable project context, boundaries, and orientation. |
| Development rules / Do and Do not | `docs/ai/Woden_Development_Rules.md` | `docs/ai/START_SESSION_PROMPT.txt`, phase specs | `CURRENT_TASK.md`, `PRODUCT.md`, `CHANGELOG.md` | Canonical source for working rules, execution discipline, and constraints. |
| Stable architecture boundaries | `ARCHITECTURE.md` | `docs/ai/Woden_Project_Context.md`, `docs/ai/Woden_Development_Rules.md`, `PRODUCT.md` | `CURRENT_TASK.md`, `Woden_Runtime_Status.md`, `NEXT_STEPS.md` | Current owner for now; later move to `docs/architecture/ARCHITECTURE.md`. |
| Product vision | `docs/ai/WODEN_PRODUCT_VISION.md` | `PRODUCT.md`, `docs/ai/Woden_Project_Context.md` | `CURRENT_TASK.md`, `PROJECT_STATUS.md`, `RELEASE_CHECKLIST.md` | Owns long-term positioning, differentiation, and strategic direction. |
| Public product overview | `PRODUCT.md` | `docs/ai/WODEN_PRODUCT_VISION.md`, `docs/ai/Woden_Project_Context.md` | `CURRENT_TASK.md`, `Woden_Runtime_Roadmap_v2.md`, detailed phase specs | Current owner for now; later move to `docs/product/PRODUCT.md`. |
| Release checklist | `RELEASE_CHECKLIST.md` | `PROJECT_STATUS.md`, `docs/ai/CURRENT_TASK.md` | `CHANGELOG.md`, `PRODUCT.md`, `Woden_Runtime_Roadmap_v2.md` | Operational checklist only, not product or roadmap narrative. |
| Changelog | `CHANGELOG.md` | `PROJECT_STATUS.md`, release notes references | `CURRENT_TASK.md`, `Woden_Runtime_Roadmap_v2.md`, `WODEN_PRODUCT_VISION.md` | Historical change record, not current task tracker. |
| Session startup prompt | `docs/ai/START_SESSION_PROMPT.txt` | `docs/ai/CURRENT_TASK.md`, `docs/ai/Woden_Project_Context.md`, `docs/ai/Woden_Development_Rules.md` | `PRODUCT.md`, `CHANGELOG.md`, phase specs | Should route new AI windows to owner documents first. |
| Historical phase specs | `docs/ai/archive/phase/` | `CURRENT_TASK.md`, `CHANGELOG.md`, `Woden_Project_Context.md` | `START_SESSION_PROMPT.txt`, `CURRENT_TASK.md`, current roadmap sections | Target archive owner path for completed phase specs. |
| Design notes / temporary audits | `docs/ai/archive/design-notes/` | `CURRENT_TASK.md`, `Woden_Project_Context.md`, `Woden_Runtime_Status.md` | `PRODUCT.md`, `WODEN_PRODUCT_VISION.md`, `START_SESSION_PROMPT.txt` | Target archive owner path for temporary audits and one-off design notes. |
| Skill system protocol | `docs/ai/Woden_Project_Context.md` | `docs/ai/Woden_Runtime_Roadmap_v2.md`, `docs/ai/Woden_Development_Rules.md`, `CURRENT_TASK.md` | `PRODUCT.md`, `CHANGELOG.md`, `RELEASE_CHECKLIST.md` | Until a dedicated skill protocol document exists, keep stable skill protocol context here. |
| Runtime Kernel protocol | `Woden_Runtime_Status.md` | `docs/ai/Woden_Runtime_Roadmap_v2.md`, `docs/ai/Woden_Project_Context.md`, `CURRENT_TASK.md` | `PRODUCT.md`, `NEXT_STEPS.md`, historical phase specs | Current-state owner for protocol layers, status, and active runtime boundary maturity. |
| SkillDraft / Skill Creation protocol | `docs/ai/Woden_Runtime_Roadmap_v2.md` | `docs/ai/Woden_Project_Context.md`, `docs/ai/WODEN_PRODUCT_VISION.md` | `CURRENT_TASK.md`, `PROJECT_STATUS.md`, `CHANGELOG.md` | Owns long-term protocol design until implementation produces a dedicated stable protocol document. |

---

## Rules

- Only owner documents may contain full canonical content.
- Other documents may link or summarize in one sentence only.
- `CURRENT_TASK.md` must be the only source of current development status.
- Roadmap must not contain daily task status.
- Project context must not contain detailed historical phase specs.
- Archive files must not be treated as current instructions.
- New AI windows should read owner documents first.

---

## Proposal, Not Yet Applied

Proposed future folder layout:

```text
docs/
  ai/
    core/
    runtime/
    skill/
    product/
    archive/
      phase/
      design-notes/
  architecture/
  product/
  release/
```

This layout is a proposal only.
It is not applied yet.
