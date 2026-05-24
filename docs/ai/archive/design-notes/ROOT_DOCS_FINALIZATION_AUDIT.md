# Root Docs Finalization Audit

## Purpose

This audit reviews the remaining root-level documentation files after the initial docs/ migration work.

Its purpose is to determine:

- which root docs should remain at root
- which should become or remain pointer stubs
- which should later move into `docs/`
- which should later archive
- which should eventually delete

This file is analysis only.
It does not move, delete, archive, rewrite, or modify any existing file.

---

## Scope Notes

- This audit covers remaining root-level documentation-like files.
- Root-level AI/runtime docs are treated differently from user-facing or release-facing files.
- There is currently **no** root `README.md` in the repository.

---

## File-by-File Audit

| File | Current Role | Active Ownership? | Canonical Docs Path Exists? | Recommended Fate | Risk If Removed Too Early |
|---|---|---|---|---|---|
| `ARCHITECTURE.md` | Root pointer stub to canonical architecture doc | No, root path no longer owns content | Yes: `docs/architecture/ARCHITECTURE.md` | Permanent stub for now; later decide whether root stub still needed | Old links, habits, and external references may break if root stub disappears too early |
| `PRODUCT.md` | Root pointer stub to canonical product overview doc | No, root path no longer owns content | Yes: `docs/product/PRODUCT.md` | Permanent stub for now; later review whether root stub is still needed | Existing references or older prompts may still open `PRODUCT.md` directly |
| `Woden_Runtime_Status.md` | Root pointer stub to canonical runtime status doc | No, root path no longer owns content | Yes: `docs/ai/runtime/Woden_Runtime_Status.md` | Transitional stub; later remove after AI/window references are fully migrated | Older AI prompts and local habits may still reference the old root path |
| `CHANGELOG.md` | Root release/history log | Yes | No canonical moved path yet | Stay at root for now; later optionally move to `docs/release/CHANGELOG.md` with stub if needed | Release/change history is still a standard root-level document and may be expected there |
| `RELEASE_CHECKLIST.md` | Root operational release checklist | Yes | No canonical moved path yet | Stay at root for now; later optionally move to `docs/release/RELEASE_CHECKLIST.md` if release docs are consolidated | Packaging/release workflows may still expect a short root path |
| `PROJECT_STATUS.md` | Legacy status snapshot mixing current state, phase history, and roadmap fragments | Weak, overlapping ownership | No canonical replacement file yet, but owner docs now exist (`CURRENT_TASK.md`, runtime status, roadmap) | Move later into `docs/ai/` or `docs/release/` only if a narrow role is defined; otherwise archive later | Still contains duplicated project truth; deleting too early may remove a familiar summary page before replacement usage settles |
| `NEXT_STEPS.md` | Legacy roadmap/order-of-work file mixing current and future sequencing | Weak, overlapping ownership | No direct moved file, but roadmap ownership exists in `docs/ai/Woden_Runtime_Roadmap_v2.md` and current status ownership exists in `docs/ai/CURRENT_TASK.md` | Archive later or convert to stub/reference later; should not remain a second roadmap owner long-term | Current users may still rely on it as a quick roadmap snapshot |
| `README.md` | Not present at root | N/A | N/A | Add later only if a root entry document is intentionally introduced | No removal risk because it does not currently exist; absence is a discoverability gap, not a cleanup problem |

---

## Recommended Final Root-Doc Policy

- Root should contain only:
  - repository entry documents that are useful to humans immediately on open
  - release / distribution / contribution surface documents
  - temporary pointer stubs for high-traffic old paths
- Root should **not** be a second home for AI runtime truth.
- Current task truth, runtime status, roadmap truth, and architecture detail should live under `docs/`.
- If a root doc points to a canonical `docs/` location, the root doc should be either:
  - a short permanent compatibility stub
  - or a temporary migration stub with a later removal date

---

## Recommended Minimal Root Docs Set

If the root is reduced to the minimum practical long-term set, keep:

- `CHANGELOG.md`
- `RELEASE_CHECKLIST.md`
- `ARCHITECTURE.md` stub, at least during the migration period
- `PRODUCT.md` stub, at least during the migration period

Conditional:

- `Woden_Runtime_Status.md` stub only while old references still exist
- `README.md` if a simple repository landing document is later added

Likely not part of the long-term minimal root set:

- `PROJECT_STATUS.md`
- `NEXT_STEPS.md`

---

## Transitional-Only Files

These files are primarily migration compatibility surfaces, not long-term owners:

- `ARCHITECTURE.md`
- `PRODUCT.md`
- `Woden_Runtime_Status.md`

These should be treated as transitional unless there is an explicit decision to keep permanent root aliases.

---

## Dangerous Duplication Sources

The most dangerous remaining root-level duplication sources are:

### `PROJECT_STATUS.md`

Why it is dangerous:

- still tries to summarize current state
- still mixes validation baseline, completed phases, current focus, and roadmap flavor
- overlaps with:
  - `docs/ai/CURRENT_TASK.md`
  - `docs/ai/runtime/Woden_Runtime_Status.md`
  - `docs/ai/Woden_Project_Context.md`
  - `docs/ai/Woden_Runtime_Roadmap_v2.md`

Recommended direction:

- either redefine it to a narrow release-facing snapshot role
- or archive it later once owner-doc usage is stable

### `NEXT_STEPS.md`

Why it is dangerous:

- still behaves like a second roadmap
- overlaps with current-task and long-term roadmap ownership
- can easily drift from both:
  - `docs/ai/CURRENT_TASK.md`
  - `docs/ai/Woden_Runtime_Roadmap_v2.md`

Recommended direction:

- eventually convert to a short pointer/reference document
- or archive it if it no longer serves a unique audience

---

## Per-File Recommendations

### `CHANGELOG.md`

- Current role:
  - release/history record
- Active ownership:
  - yes
- Canonical docs path:
  - not yet
- Recommendation:
  - stay at root for now
  - later optional move to `docs/release/CHANGELOG.md` only if release docs are fully consolidated

### `RELEASE_CHECKLIST.md`

- Current role:
  - operational release checklist
- Active ownership:
  - yes
- Canonical docs path:
  - not yet
- Recommendation:
  - stay at root for now
  - later optional move to `docs/release/RELEASE_CHECKLIST.md`

### `PROJECT_STATUS.md`

- Current role:
  - legacy project snapshot and mixed-status summary
- Active ownership:
  - partially, but conflicted
- Canonical docs path:
  - no single replacement file, but owner coverage now exists across active AI docs
- Recommendation:
  - do not keep as a broad status owner long-term
  - either narrow its scope later or archive later

### `NEXT_STEPS.md`

- Current role:
  - legacy roadmap / sequencing summary
- Active ownership:
  - partially, but conflicted
- Canonical docs path:
  - no single moved file, but roadmap ownership now exists
- Recommendation:
  - likely archive later or reduce to a reference-only bridge

### `ARCHITECTURE.md`

- Current role:
  - root compatibility stub
- Active ownership:
  - no
- Canonical docs path:
  - yes
- Recommendation:
  - keep as stub for now
  - later remove only after reference migration is clearly complete

### `PRODUCT.md`

- Current role:
  - root compatibility stub
- Active ownership:
  - no
- Canonical docs path:
  - yes
- Recommendation:
  - keep as stub for now
  - later review based on whether a root product alias still helps users

### `Woden_Runtime_Status.md`

- Current role:
  - root compatibility stub
- Active ownership:
  - no
- Canonical docs path:
  - yes
- Recommendation:
  - transitional stub only
  - later remove after prompts, handoff docs, and AI habits no longer point to root

### `README.md`

- Current role:
  - absent
- Active ownership:
  - not applicable
- Canonical docs path:
  - not applicable
- Recommendation:
  - do not treat as a cleanup deletion topic
  - consider adding a simple root entry document later if repo discoverability matters

---

## Recommended Final Root Layout

### Long-term likely keep at root

- `CHANGELOG.md`
- `RELEASE_CHECKLIST.md`
- optional `README.md` if intentionally added later

### Transitional stubs

- `ARCHITECTURE.md`
- `PRODUCT.md`
- `Woden_Runtime_Status.md`

### Likely to narrow, archive, or remove later

- `PROJECT_STATUS.md`
- `NEXT_STEPS.md`

---

## Final Recommendation

The root cleanup should proceed conservatively:

1. Keep release-facing and human-expected root docs in place.
2. Keep current stubs while migration references are still fresh.
3. Treat `PROJECT_STATUS.md` and `NEXT_STEPS.md` as the next high-risk duplication review targets.
4. Do not remove stubs or mixed root docs until their remaining audience is clear.

The main remaining duplication risk at root is no longer architecture or product detail.
It is the pair:

- `PROJECT_STATUS.md`
- `NEXT_STEPS.md`

Those two files are the strongest candidates for a later narrowing, archive, or stub-conversion decision.
