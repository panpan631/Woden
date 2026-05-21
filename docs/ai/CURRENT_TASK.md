# Current Active Phase

Phase Codebase Hardening

## Current Goal

Reduce AI-generated technical debt and improve long-term maintainability.

## Current Priorities

1. Split oversized files safely
2. Preserve IPC contracts
3. Preserve current UX behavior
4. Remove deprecated paths
5. Normalize architecture boundaries

## Current Test Baseline

- 41 test files
- 602 / 602 tests passing

## Current Known Risks

- AIWorkspaceWindow.tsx oversized
- App.tsx oversized
- AiChatPage.tsx oversized
- aiConversationRepository.ts oversized
- Some legacy AI chat paths still exist
- firstRun.test.ts flaky under full-suite parallelism

## Forbidden

- No large redesigns
- No navigation rewrites
- No unrelated architecture changes
- No rewriting working systems
- No full-file rewrites unless explicitly requested
