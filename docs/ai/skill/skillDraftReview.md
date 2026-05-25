# SkillDraft Review Layer v0

> Protocol-only review metadata for human-reviewable draft analysis.

## Purpose

The SkillDraft Review Layer sits between **SkillDraft** (the product-layer intent description) and the **future Review UI** (renderer). It provides deterministic, protocol-only review metadata derived purely from a SkillDraft's existing fields — no AI, no execution, no IPC, no filesystem access.

## Pipeline Position

```
SkillIntent (AI understanding)
    ↓
SkillDraft (reviewable intent description)
    ↓
SkillDraft Review Layer ⬅️ YOU ARE HERE
    ↓ (protocol metadata only)
Future Review UI (renderer — not yet implemented)
    ↓
SafeTaskSpec → RuntimeMapper → RuntimePlan → Execution
```

The Review Layer generates review metadata that a future UI will consume. It does **not** execute, approve, or reject anything. It only classifies and describes.

## Protocol Types

### SkillDraftReviewState

Where the review is in its lifecycle:

| State | Meaning |
|---|---|
| `pending` | Review has not started |
| `in_progress` | Review is being conducted (medium issues found) |
| `completed` | Review is finished with a decision |
| `requires_human` | Automated review determined manual review needed |

### SkillDraftReviewDecision

The decision derived from automated review analysis:

| Decision | Meaning |
|---|---|
| `approved` | Draft is safe to proceed (no issues or only low/medium informational) |
| `rejected` | Draft cannot proceed in its current form (critical issues or unsupported capability) |
| `changes_requested` | Draft needs clarification or modification (high severity, missing info, or unclear goal) |

### SkillDraftReviewIssue

A single issue found during draft analysis:

```typescript
interface SkillDraftReviewIssue {
  readonly category: SkillDraftReviewIssueCategory;
  readonly severity: SkillDraftReviewSeverity;
  readonly message: string;
  readonly field?: string;  // Reference to which SkillDraft field triggered the issue
}
```

### SkillDraftReviewSummary

The aggregated review output:

```typescript
interface SkillDraftReviewSummary {
  readonly state: SkillDraftReviewState;
  readonly decision: SkillDraftReviewDecision;
  readonly issues: readonly SkillDraftReviewIssue[];
  readonly recommendation: SkillDraftReviewRecommendation;
  readonly requiresManualReview: boolean;
  readonly issueCount: number;
  readonly criticalCount: number;
  readonly highCount: number;
  readonly mediumCount: number;
  readonly lowCount: number;
}
```

## Review Issue Categories (7)

| Category | Meaning | Example Trigger |
|---|---|---|
| `missing_information` | Draft lacks required details | `missingInfo` fields present, `reviewStatus: "needs_clarification"` |
| `destructive_operation` | Draft performs destructive actions | `riskType: "delete"`, `allowedActions` includes `delete_file` |
| `external_access` | Draft accesses external resources | `riskType: "network_lookup"`, `authorityBoundary: "external_network"` |
| `overwrite_risk` | Draft may modify existing files | `riskType: "overwrite_modify"`, `authorityBoundary: "local_modify"` |
| `unsupported_capability` | Capability/risk mismatch | `capabilityCategory: "destructive_operation"` with non-delete `riskType` |
| `unsafe_request` | Draft is unclear or high-risk | `riskType: "unknown"`, `reviewStatus: "rejected"`, `authorityBoundary: "shell_system_access"` |
| `unclear_goal` | User goal is too vague | Empty or very short (`<10 chars`) `sourceIntentUserGoal` |

## Severity Model

| Severity | Meaning | Effect on Summary |
|---|---|---|
| `low` | Informational, no blocking concern | Does not block or require human review |
| `medium` | May require attention before proceeding | Sets state to `in_progress`, does not require human review alone |
| `high` | Should be reviewed before execution | Sets state to `requires_human`, `requiresManualReview: true` |
| `critical` | Must be resolved before any action | Sets decision to `rejected`, recommendation to `reject`, `requiresManualReview: true` |

## Review Recommendations (5)

| Recommendation | Meaning | When Used |
|---|---|---|
| `request_clarification` | More information needed from the user | `missing_information` or `unclear_goal` issues present |
| `allow_read_only` | Safe to execute as read-only | No issues found (clean draft) |
| `require_preview` | A preview must be shown before execution | `overwrite_risk` issues present |
| `reject` | Draft is unsafe or invalid | Critical severity issues or unsupported capability |
| `require_runtime_confirmation` | Runtime must confirm before action | `destructive_operation`, `external_access`, `unsafe_request` (non-critical) |

## Deterministic Review Helpers

### `generateDraftReviewSummary(draft)`

Primary entry point. Generates a complete review summary from a SkillDraft:

1. Calls `generateReviewIssues(draft)` to find all issues
2. Derives the decision from the issues
3. Derives the review state from the draft and issues
4. Derives the primary recommendation
5. Determines whether manual review is required
6. Counts issues by severity

**Deterministic**: identical draft → identical summary. No timestamps, no randomness.

### `generateReviewIssues(draft)`

Generates all review issues by analyzing the draft's protocol fields:

- **reviewStatus**: rejected → `unsafe_request` (critical); needs_clarification → `missing_information` (high)
- **missingInfo**: each item → `missing_information` (medium)
- **riskType**: delete → `destructive_operation` (critical); overwrite_modify → `overwrite_risk` (high); unknown → `unsafe_request` (high); dependency_install → `unsafe_request` (medium); network_lookup → `external_access` (medium)
- **authorityBoundary**: shell_system_access → `unsafe_request` (critical); deduplicates with riskType where already covered
- **capabilityCategory**: destructive_operation with non-delete riskType → `unsupported_capability` (medium)
- **sourceIntentUserGoal**: empty → `unclear_goal` (medium); `<10 chars` → `unclear_goal` (low)
- **allowedActions**: delete_file with non-delete riskType → `destructive_operation` (high)
- **forbiddenActions**: local_modify with no forbidden actions → `unsafe_request` (medium)

Issues are sorted by severity (critical first), preserving insertion order within same severity.

### `requiresManualReview(draft)`

Efficient check — returns `true` if:
- `reviewStatus` is `"rejected"` or `"needs_clarification"`
- Any issue has `"high"` or `"critical"` severity
- Decision is `"rejected"` or `"changes_requested"`

Short-circuits on `reviewStatus` before generating full issues.

### `isReviewSummaryProtocolOnly(summary)`

Runtime invariant check — verifies the summary contains no execution-related fields (no function types, no keys like `execute`, `run`, `spawn`, `handler`, `script`, etc.).

## Issue Generation Rules

### From `reviewStatus`

| reviewStatus | Issue Category | Severity |
|---|---|---|
| `rejected` | `unsafe_request` | critical |
| `needs_clarification` | `missing_information` | high |
| `draft` | _(no issue)_ | — |

### From `riskType`

| riskType | Issue Category | Severity |
|---|---|---|
| `delete` | `destructive_operation` | critical |
| `overwrite_modify` | `overwrite_risk` | high |
| `unknown` | `unsafe_request` | high |
| `dependency_install` | `unsafe_request` | medium |
| `network_lookup` | `external_access` | medium |
| `new_output` | _(no issue)_ | — |
| `read_only` | _(no issue)_ | — |

### From `authorityBoundary`

| authorityBoundary | Issue Category | Severity | Note |
|---|---|---|---|
| `shell_system_access` | `unsafe_request` | critical | Never suppressed |
| `external_network` | `external_access` | medium | Suppressed if riskType already `network_lookup` |
| `dependency_install` | `unsafe_request` | medium | Suppressed if riskType already `dependency_install` |
| `local_modify` | `overwrite_risk` | medium | Suppressed if riskType `overwrite_modify` or `delete` |
| `local_read_only` | _(no issue)_ | — | Safest boundary |

### From `capabilityCategory`

| Category Condition | Issue Category | Severity |
|---|---|---|
| `destructive_operation` with non-`delete` riskType | `unsupported_capability` | medium |
| Other categories | _(no issue)_ | — |

### From `sourceIntentUserGoal`

| Goal Length | Issue Category | Severity |
|---|---|---|
| Empty (0 chars) | `unclear_goal` | medium |
| Very short (<10 chars) | `unclear_goal` | low |
| 10+ chars | _(no issue)_ | — |

### From `allowedActions`

| Condition | Issue Category | Severity |
|---|---|---|
| Contains `delete_file` with non-`delete` riskType | `destructive_operation` | high |
| Contains `network_request` outside `external_network`/`dependency_install` boundary | `external_access` | medium |

### From `forbiddenActions`

| Condition | Issue Category | Severity |
|---|---|---|
| `local_modify` boundary with **no** forbidden actions | `unsafe_request` | medium |

## Recommendation Derivation

Priority ordering (first match wins):

1. Any critical issue → **`reject`**
2. Unsupported capability → **`reject`**
3. Missing information → **`request_clarification`**
4. Unclear goal → **`request_clarification`**
5. Destructive operation → **`require_runtime_confirmation`**
6. Overwrite risk → **`require_preview`**
7. External access → **`require_runtime_confirmation`**
8. Unsafe request (non-critical) → **`require_runtime_confirmation`**
9. No issues → **`allow_read_only`**

## Decision Derivation

1. Any critical issue → **`rejected`**
2. Unsupported capability → **`rejected`**
3. Missing information or unclear goal → **`changes_requested`**
4. Any high-severity issue → **`changes_requested`**
5. Only low/medium informational issues → **`approved`**
6. No issues → **`approved`**

## State Derivation

| Condition | State |
|---|---|
| `reviewStatus` is `"rejected"` | `completed` |
| `reviewStatus` is `"needs_clarification"` | `requires_human` |
| Decision is `"rejected"` | `completed` |
| Decision is `"changes_requested"` | `requires_human` |
| High or critical issues present | `requires_human` |
| Medium issues present (no high/critical) | `in_progress` |
| No significant issues | `completed` |

## Protocol-Only Invariants

The Review Layer **must not** include:

| Category | Examples |
|---|---|
| Execution fields | `execute`, `run`, `spawn`, `exec`, `handler`, `script`, `shell`, `command`, `process`, `callback` |
| Timestamps | `createdAt`, `timestamp`, `date` |
| Randomness | `random`, `nonce`, `uuid` |
| AI calls | No LLM inference, no classification AI |
| IPC | No inter-process communication |
| Filesystem | No reads, writes, or database operations |
| UI | No renderer components, no React state |
| Runtime authority | Does not grant or deny execution — only classifies |

## Tests

Tests are in `tests/skillDraftReview.test.ts`. Acceptance criteria:

1. **Deterministic review output**: Same draft → identical summary across multiple calls
2. **Risk severity correctness**: Each risk type produces correct severity (delete→critical, overwrite→high, etc.)
3. **Review issue generation**: All 7 categories covered, all fields generate appropriate issues
4. **Review recommendation consistency**: All 5 recommendations appear across different drafts
5. **Immutability**: Draft is not mutated by any review function
6. **No execution fields**: Summary and issues contain no execution-related properties
7. **requiresManualReview correctness**: Matches summary field, handles all risk types
8. **generateDraftReviewSummary integration**: State/decision/recommendation consistency
9. **Edge cases**: All risk types, empty arrays, long missingInfo, readonly shape verification

## File Ownership

| File | Role |
|---|---|
| `shared/skillDraftReview.ts` | Protocol types, helpers, pure functions |
| `tests/skillDraftReview.test.ts` | Comprehensive test coverage |

**Not allowed in**: `renderer/`, `main/`, `scripts/`, `database/`

## Future Extensions (Deferred)

The following are **explicitly out of scope** for v0:
- Renderer UI components for review display
- IPC handlers for review data transport
- Runtime orchestration (review does not execute anything)
- Registry integration (review does not register skills)
- Database writes (review does not persist state)
- Workflow engine behavior (review does not coordinate multi-step flows)