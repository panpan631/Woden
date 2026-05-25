================================================================
Woden Runtime UI — Continuation Context Pack
================================================================

Created: 2026-05-26

Purpose:
Allow a new ChatGPT/Codex window to continue Woden development
without losing architecture boundaries or UI/runtime context.

================================================================
KEY ARCHITECTURE BOUNDARIES
================================================================

1. Skill Center actions are mostly renderer placeholders
   - SkillsPage.tsx renders the Skill Center UI
   - Many action buttons dispatch but don't yet wire to runtime
   - Real execution authority lives in main process (ipc/)

2. Opening Skill != Runtime execution
   - Opening a skill card shows a preview/detail view
   - Execution requires explicit user confirmation through the
     Preview -> Confirmation -> Runtime -> Summary flow

3. Runtime owns execution authority
   - Runtime execution is gated and controlled by main process
   - Renderer requests execution; Runtime validates and runs
   - Results flow back through ipc channels (event bus)

4. Preview → Confirmation → Runtime → Summary flow
   - Standard flow sequence for all skill execution
   - Preview shows what will happen
   - Confirmation gates actual execution
   - Runtime executes (in main process)
   - Summary reports results back to renderer

5. Workspace reference != execution
   - A workspace may reference a skill (for display/reuse)
   - Reference does not imply active execution
   - Execution must be explicitly triggered per the flow above

================================================================
CURRENT SKILL RUNTIME PATTERNS
================================================================

- interactive:    User-driven step-by-step interaction
- file_pipeline:  Batch file processing pipeline
- hybrid:         Mixed interactive + batch
- launcher:       Launch external tools/applications

================================================================
CURRENT FOCUS
================================================================

Runtime UI protocol stabilization
  - SkillDraftRuntimePreparation → runtime confirmation flow
  - SkillDraftReviewFlow integration
  - safeTaskSpec normalization and parsing

================================================================
CURRENT PARALLEL WORK
================================================================

Phase 2.1 Runtime Environment Validation
  - Runtime boundary checks in shared/runtimeBoundaries.ts
  - Script error classification and repair prompts
  - Runtime plan consumption tracking

================================================================
SHARED RUNTIME PROTOCOL FILES (included in ZIP)
================================================================

  shared/skillRuntimePattern.ts
  shared/runtimeMapper.ts
  shared/runtimePlan.ts
  shared/safeTaskSpec.ts
  shared/skillDraft.ts
  shared/skillDraftReview.ts
  shared/skillDraftReviewFlow.ts
  shared/skillDraftRuntimePreparation.ts
  shared/skillDraftToSafeTaskSpec.ts
  shared/skillIntentNormalizer.ts
  shared/skillClarification.ts
  shared/skillClarificationResolver.ts

================================================================
INCLUDED FILES
================================================================

docs/                           (34 files)
  docs/ai/                      - AI context and prompts
  docs/architecture/            - Architecture decisions
  docs/product/                 - Product documentation
  docs/release/                 - Release notes
  docs/ui/                      - UI specifications

shared/                         (12 runtime protocol files)
  runtime protocol files listed above

renderer/
  SkillsPage.tsx                - Main Skill Center page
  styles.css                    - Global styles
  components/skills/            (22 skill UI components)
  components/skillDraft/        (7 skill draft components)

tests/
  SkillsPage.test.tsx
  SkillRuntimePreviewFlow.test.tsx
  skillRuntimePattern.test.ts

Root:
  CONTEXT_README.txt
  package.json
  tsconfig.json
  vite.config.ts
  Woden_Runtime_Status.md

================================================================
CURRENT MAJOR GIT TAGS
================================================================

Refer to local git log for latest tags:
  $ git tag --list 'v*' --sort=-v:refname

Notable reference points (from git history):
  - d38178da4e9d35bf0681b7860f498c6543e19326 (latest commit)

================================================================