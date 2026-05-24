# Active AI Docs Dedup Audit

## Scope

This audit reviews only the current active AI-facing documents:

- `docs/ai/CURRENT_TASK.md`
- `docs/ai/Woden_Project_Context.md`
- `docs/ai/Woden_Development_Rules.md`
- `docs/ai/Woden_Runtime_Roadmap_v2.md`
- `docs/ai/WODEN_PRODUCT_VISION.md`
- `docs/ai/START_SESSION_PROMPT.txt`

This file is analysis only.
It does not move, rewrite, merge, delete, or archive any existing document.

---

## 1. Responsibility Analysis

### `docs/ai/CURRENT_TASK.md`

**What it currently owns**
- current active phase
- recent completed phase summary
- current technical baseline
- current Knowledge Vault limitations
- some runtime kernel status
- deferred backlog notes
- forbidden implementation reminders

**What it should own**
- current phase
- current task focus
- current blockers
- immediate next priorities
- hard “do not do yet” items relevant to the current phase

**What it should stop containing**
- detailed runtime protocol layer status
- long historical sprint summaries
- medium-term roadmap ordering
- broad productization order
- large deferred technical debt catalogs unrelated to immediate work

### `docs/ai/Woden_Project_Context.md`

**What it currently owns**
- project identity
- architecture layering
- key directories
- IPC / preload chain
- official skill registry rules
- runtime philosophy
- runtime kernel layer summary
- phase conventions
- some dynamic baseline/status data

**What it should own**
- stable project context for new AI windows
- stable architecture orientation
- stable layering rules
- stable ownership concepts
- stable runtime philosophy at a high level

**What it should stop containing**
- current baseline counts
- current version / latest tag
- completed phase tables
- runtime current-state milestone tracking
- detailed protocol maturity status better owned by runtime status docs

### `docs/ai/Woden_Development_Rules.md`

**What it currently owns**
- agent execution rules
- prompting rules
- model usage strategy
- hardening safety rules
- official skill registry rules
- architecture and module boundary rules
- historical lessons
- phase status snapshots

**What it should own**
- development discipline
- AI/agent execution constraints
- “do / do not” rules
- validation expectations
- codebase handling rules

**What it should stop containing**
- current phase status
- stable architecture details that belong in architecture/context docs
- runtime protocol descriptions
- owner-like product or roadmap content

### `docs/ai/Woden_Runtime_Roadmap_v2.md`

**What it currently owns**
- runtime kernel sequence
- SafeTaskSpec → RuntimePlan long-term evolution
- skill creation protocol concepts
- controlled script generation / repair / audit / task graph phases
- privacy-first mode and future runtime modules

**What it should own**
- long-term runtime protocol roadmap
- phase ordering for runtime-specific capabilities
- future runtime orchestration sequence
- future SkillDraft / runtime protocol relationship

**What it should stop containing**
- near-term sprint-like planning tone
- UI wording details unless directly required by runtime design
- current status assertions that belong in current task or runtime status docs

### `docs/ai/WODEN_PRODUCT_VISION.md`

**What it currently owns**
- product positioning
- differentiators
- context engineering vision
- explainability/value framing
- target users
- barriers/moats
- high-level product roadmap

**What it should own**
- long-term product vision
- strategic positioning
- differentiation
- target user and value framing

**What it should stop containing**
- active phase progression
- runtime protocol specifics
- current project execution sequencing
- implementation-order detail better owned by runtime roadmap or current task docs

### `docs/ai/START_SESSION_PROMPT.txt`

**What it currently owns**
- startup instructions for a new AI window
- which docs to read first
- some active baseline and skill registry rules

**What it should own**
- startup routing only
- read-order guidance
- short non-negotiable references to owner docs

**What it should stop containing**
- independently maintained status/baseline numbers
- restated canonical rules that already live in owner docs
- duplicated product or roadmap explanation

---

## 2. Duplication Analysis

### Runtime philosophy duplicated

The following concepts appear in more than one active doc:

- “Woden is not a generic chatbot / autonomous agent”
- “The runtime must not trust AI by default”
- “SafeTaskSpec is the core boundary”
- “Prompt is not the core”
- “Task Graph must not be implemented yet”

Primary overlap:
- `Woden_Project_Context.md`
- `Woden_Runtime_Roadmap_v2.md`
- `CURRENT_TASK.md` via runtime references

### SafeTaskSpec protocol duplicated

SafeTaskSpec / RuntimePlan / Runtime boundary language appears across:

- `Woden_Project_Context.md`
- `Woden_Runtime_Roadmap_v2.md`
- `CURRENT_TASK.md`
- partly implied in `START_SESSION_PROMPT.txt`

This creates ambiguity between:
- stable context
- current runtime status
- future roadmap

### “Runtime must not trust AI” repeated

This principle is strategically important, but it is currently repeated as both:
- philosophy
- roadmap rationale
- current-phase instruction

It should have one stable owner and lightweight references elsewhere.

### Current task vs roadmap overlap

`CURRENT_TASK.md` currently contains:
- immediate work
- deferred notes
- productization order
- medium-term sequence

That overlaps with:
- `Woden_Runtime_Roadmap_v2.md`
- to a lesser extent `WODEN_PRODUCT_VISION.md`

### Roadmap vs product vision overlap

`Woden_Runtime_Roadmap_v2.md` and `WODEN_PRODUCT_VISION.md` both discuss:
- where Woden is going
- future capabilities
- why Woden is different

But they do so from different layers:
- roadmap = runtime protocol evolution
- vision = product positioning

The boundary is currently too soft.

### Development rules vs architecture overlap

`Woden_Development_Rules.md` and project/architecture docs overlap on:
- directory responsibilities
- import direction
- layering rules
- cross-process boundary expectations

That creates dual ownership for architecture constraints.

---

## 3. Recommended Future Boundaries

### `CURRENT_TASK.md`

- Canonical responsibility:
  - current development status only
- Allowed references:
  - `Woden_Project_Context.md`
  - `Woden_Runtime_Roadmap_v2.md`
  - `Woden_Development_Rules.md`
- Forbidden duplication:
  - long-term roadmap
  - stable architecture explanation
  - detailed runtime protocol design

### `Woden_Project_Context.md`

- Canonical responsibility:
  - stable project context for new AI windows
- Allowed references:
  - `ARCHITECTURE.md`
  - `Woden_Runtime_Roadmap_v2.md`
  - `CURRENT_TASK.md`
- Forbidden duplication:
  - current status tracker
  - historical phase detail
  - deep runtime milestone tracking

### `Woden_Development_Rules.md`

- Canonical responsibility:
  - development execution rules and constraints
- Allowed references:
  - `ARCHITECTURE.md`
  - `CURRENT_TASK.md`
- Forbidden duplication:
  - current phase status
  - runtime roadmap content
  - product vision content

### `Woden_Runtime_Roadmap_v2.md`

- Canonical responsibility:
  - long-term runtime protocol roadmap
- Allowed references:
  - `Woden_Project_Context.md`
  - `Woden_Runtime_Status.md`
  - `WODEN_PRODUCT_VISION.md`
- Forbidden duplication:
  - current daily task tracking
  - sprint backlog
  - general development rules

### `WODEN_PRODUCT_VISION.md`

- Canonical responsibility:
  - strategic product vision and differentiation
- Allowed references:
  - `PRODUCT.md`
  - `Woden_Project_Context.md`
  - `Woden_Runtime_Roadmap_v2.md`
- Forbidden duplication:
  - runtime protocol spec detail
  - current phase status
  - implementation-order detail

### `START_SESSION_PROMPT.txt`

- Canonical responsibility:
  - startup routing and read order
- Allowed references:
  - all owner docs
- Forbidden duplication:
  - maintained baseline numbers
  - independent project truth
  - long-form product, roadmap, or rule restatements

---

## 4. Suggested Cleanup Actions

### `CURRENT_TASK.md`
- Keep
- Trim
- Move section elsewhere:
  - detailed runtime kernel status to runtime status doc
  - long historical sprint summaries to archive/reference docs
  - productization order to roadmap doc

### `Woden_Project_Context.md`
- Keep
- Trim
- Convert some sections to reference only:
  - dynamic baseline/version/tag data
  - completed phase tracking
  - detailed runtime current-state layer status

### `Woden_Development_Rules.md`
- Keep
- Trim
- Split by ownership conceptually:
  - pure development rules remain
  - stable architecture details should defer to architecture/context docs

### `Woden_Runtime_Roadmap_v2.md`
- Keep
- Trim
- Move section elsewhere:
  - current-state assertions to runtime status or current task docs
  - UI wording specifics to future skill/runtime design docs if needed

### `WODEN_PRODUCT_VISION.md`
- Keep
- Trim
- Convert runtime-specific sequences to reference only

### `START_SESSION_PROMPT.txt`
- Keep
- Trim
- Convert to reference only where it currently restates canonical rules and baseline state

---

## 5. Especially Dangerous Overlaps

### `CURRENT_TASK.md` behaving like roadmap

Danger:
- active work and future sequencing get mixed
- AI sessions may treat deferred ideas as current implementation instructions

### `Woden_Project_Context.md` behaving like architecture + runtime status

Danger:
- stable context becomes noisy and time-sensitive
- new AI windows may read outdated baseline numbers and phase states as canonical

### `Woden_Runtime_Roadmap_v2.md` behaving like sprint planning

Danger:
- long-term protocol sequencing becomes polluted by near-term implementation chatter
- roadmap loses its role as a stable future design document

### `WODEN_PRODUCT_VISION.md` behaving like runtime protocol spec

Danger:
- product positioning and protocol design get conflated
- future readers cannot tell whether a statement is strategic vision or implementation boundary

### `Woden_Development_Rules.md` behaving like architecture owner

Danger:
- architecture constraints get duplicated in both rules and architecture docs
- future edits drift apart and create contradictory instructions

### `START_SESSION_PROMPT.txt` behaving like a status document

Danger:
- new AI windows ingest stale baseline numbers or duplicated rules before reading owner docs
- session prompt becomes another unofficial owner

---

## 6. Minimal Active AI Docs Set

If Woden had to keep only the minimum long-term active AI docs, the recommended set would be:

### 1. `docs/ai/CURRENT_TASK.md`

Why:
- one canonical source for current work
- most important document for active execution

### 2. `docs/ai/Woden_Project_Context.md`

Why:
- one stable orientation document for new AI windows
- provides architecture, identity, and context entry point

### 3. `docs/ai/Woden_Development_Rules.md`

Why:
- one canonical source for working discipline and constraints

### 4. `docs/ai/Woden_Runtime_Roadmap_v2.md`

Why:
- one canonical source for long-term runtime evolution

### 5. `docs/ai/WODEN_PRODUCT_VISION.md`

Why:
- one canonical source for strategic product direction

### 6. `docs/ai/START_SESSION_PROMPT.txt`

Why:
- lightweight entrypoint that tells new AI windows which owner docs to read first

This minimal set works because it separates:
- current execution
- stable context
- working rules
- runtime future
- product future
- session bootstrapping

---

## Recommended Dedup Direction

The safest future cleanup direction is:

1. reduce `START_SESSION_PROMPT.txt` to routing only
2. reduce `CURRENT_TASK.md` to active work only
3. reduce `Woden_Project_Context.md` to stable context only
4. reduce `Woden_Development_Rules.md` to execution rules only
5. keep `Woden_Runtime_Roadmap_v2.md` as future runtime design only
6. keep `WODEN_PRODUCT_VISION.md` as strategic product vision only

That preserves all six active docs while removing overlapping ownership.
