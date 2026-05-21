---
# Current Active Phase

Phase UI-Polish (Next)

## Previous Phases
Phase Codebase Hardening - COMPLETE
Phase AI-Chat-Enhanced - COMPLETE
Phase Foundation-Hardening - COMPLETE

## Current Test Baseline
- 45 test files
- 661 / 661 tests passing

## Latest Commit
- d2da215e

---

## Foundation-Hardening Status

### Sprint 1 - Renderer Error Boundary [DONE] ✅ COMPLETE
- Global AppErrorBoundary added
- Mounted in renderer/main.tsx
- AppErrorBoundary tests added
- No IPC/preload/main/database changes

### Sprint 2 - Backup/Restore UX + overwrite restore safety [DONE] ✅ COMPLETE

#### Files Changed
- `renderer/SettingsPage.tsx` — Added: Export Backup button, overwrite confirmation modal (typed "確認" confirmation), destructive warning listing all data categories, safety-backup-failed warning banner
- `main/services/backupService.ts` — Added: safety backup guardrail before overwrite (auto-export to temp dir), `skipSafetyBackup` option in ImportOptions
- `main/services/backupServiceHelpers.ts` — `clearCoreRepositories` already clears workspaces, vault entries, AND all conversations (global + workspace-scoped) via `listAllConversations` → `deleteConversation` loop. No changes needed — already correct.
- `shared/backupTypes.ts` — `ImportOptions` already had `skipSafetyBackup?: boolean`
- `tests/backupService.test.ts` — 35 tests total, covering all Sprint 2 scenarios

#### Bug Fix Approach
- **Overwrite clearing bug**: `clearCoreRepositories` already calls `conversationRepo.listAllConversations()` which returns ALL conversations regardless of workspace scope, then deletes each one via `deleteConversation`. This was already correct — the original implementation clears both global and workspace-scoped conversations. Test added to verify.
- **Preview reliability**: `labelForDate()` helper in SettingsPage validates ISO dates before rendering, falls back to "不明" for invalid/missing dates. `hasAnyCounts()` helper detects all-zero previews and shows a warning banner.
- **Overwrite safeguards**: Two-step confirmation — first the import preview modal, then a destructive warning modal requiring typed "確認" confirmation before executing.
- **Backup-before-restore**: Before overwrite, `importBackup` auto-exports a safety backup to the temp directory. If it fails, overwrite is aborted with a clear error (`safetyBackupFailed: true`). User can bypass with `skipSafetyBackup: true`.

#### Tests Added
1. overwrite clears ALL conversations including workspace-scoped ones
2. overwrite clears global conversations (workspaceId = null)
3. overwrite aborts if safety backup fails (writeFile failure)
4. overwrite aborts if safety backup fails (mkdir failure)
5. skipSafetyBackup bypasses guardrail and proceeds
6. previewImport returns correct counts for all categories
7. previewImport handles zero-count data without confusion
8. previewImport includes valid exportedAt date
9. previewImport exposes version string
10. exportBackup returns stats suitable for UI notice
11. exportBackup returns error for toast on failure

#### Final Test Counts
- 44 test files, 653 tests passing
- TypeScript: `tsc -p tsconfig.json --noEmit` — clean
- TypeScript: `tsc -p tsconfig.node.json --noEmit` — clean
- Backup file compatibility preserved (version "9" maintained)

#### Deferred Follow-ups
- No deferred items — Sprint 2 scope fully achieved

### Sprint 3 - Database Migration Framework [DONE] ✅ COMPLETE
- schema_version tracking added
- migrationRunner implemented
- database/migrations registry created
- 001_initial no-op baseline migration
- upgrade-path tests added

---

## Productization Order (after Foundation-Hardening)

1. UI-Polish
   - visual consistency
   - layout cleanup
   - component style unification
   - dark mode polish
   - based on approved v0.app design direction

2. Memory-Intelligence
   - Vault as long-term memory layer
   - auto/assisted save important AI outputs to Vault
   - associate Vault entries with workspace / conversation / skill
   - allow AI chat to reference relevant Vault entries
   - user controls what memory enters context
   - do NOT implement knowledge graph yet

3. Full Product QA
   - full manual testing across all product modules
   - identify functional bugs, UX logic bugs, confusing flows, and incomplete product paths
   - fix product-level bugs before packaging

4. Windows Packaging
   - build installer/package
   - validate first-run install
   - validate DeepSeek key setup
   - validate local data persistence
   - validate backup/restore and migration behavior

5. Local Beta Testing
   - small group usage
   - feedback collection
   - crash/log export
   - known issues list

6. macOS Packaging
   - deferred until Mac hardware is available
   - validate macOS paths, permissions, Gatekeeper/signing behavior, and data location

7. Skill-Validator

8. Skill-3 — Natural Language Skill Builder

9. Skill-4 — Skill Safety Layer

10. Skill-5 — Multi-Skill Ecosystem

11. Woden-Store

12. MCP-Plugin

13. Task-Agent 6A / 6B

14. Autonomous Workflow v1

---

## Completed AI-Chat-Enhanced Sprints (historical)

### Sprint 1 - File Upload Enhancement [DONE]
- PDF, TXT, MD, DOCX, CSV parsing via fileParser
- Auto-truncation with token budget awareness
- Vision-image support gated on model capability

### Sprint 2 - Slash Commands + Conversation Search [DONE]
- /clear, /save, /export, /analyze slash commands
- Full-text conversation search with highlight-and-jump

### Sprint 3 - Message Bookmark / Pin [DONE]
- Bookmark/pin flags on messages table
- Filtered bookmark view

### Sprint 4 - Block-based AI Output [DONE]
- AI messages are parsed into typed blocks at render time
- Block types: heading, paragraph, code, list, blockquote
- Per-block toolbar: copy, bookmark (local-only), save to Vault
- Implementation detail: blocks are renderer-only
  - Parsed from message.content markdown via parseMessageBlocks()
  - No block persistence in database
  - No block_index column in messages table
  - No DB schema changes, no IPC changes
  - message.content remains source of truth
  - Re-parsing is deterministic (stable block IDs)

### Sprint 5 - Skill Candidate fallback flow [DONE]
- AI Output Block: Save as Skill Candidate button
- Saves block content to Vault via window.workspace.vaultAddNote()
- Stored as Vault note titled Skill Candidate - {preview}
- Out of scope / deferred:
  - No SkillStep model exists in codebase
  - No skill:create / skill:addStep IPC handler
  - Full convert Vault note to Skill Step flow not yet implemented
  - Manual Skill creation remains user-driven

---

## Deferred Notes

- Skill Center content taxonomy refresh is deferred to Skill-Enhanced
- Current Skill Hub cards may still reflect early product-thinking framework content
- Do not rewrite Skill Center content before Skill architecture redesign
- Packaging happens after UI-Polish, Memory-Intelligence, and Full Product QA
- macOS packaging is deferred until Mac hardware is available
- Intelligence Feeds / external source watching can be considered later under Memory-Intelligence or after Local Beta
- Knowledge graph is explicitly deferred; first memory implementation should be Vault-based

---

## Deferred from Earlier Phases (still open)

- AIWorkspaceWindow hook extraction (useAIWorkspaceStream, useAIWorkspaceConversations)
- aiConversationRepository ConversationOps/MessageOps extraction
- FileReadResult extraction from shared/types.ts
- Core entity types extraction from shared/types.ts
- main/chatHistory.ts cleanup
- sendAiMessage / ai:sendMessage migration
- Normalize IPC boundaries
- Unify SkillDetailLayout
- SkillFormRenderer.tsx 600+ lines

## Known Technical Debt (Accepted)

### Type-only Circular Dependencies
Status: Deferred intentionally. Not a blocker.

1. shared/types.ts <-> shared/ai/windowTypes.ts
   - Nature: type-only circular dependency
   - Runtime risk: none
   - Root cause: FileReadResult defined in shared/types.ts, referenced back by windowTypes.ts
   - Fix: extract FileReadResult to shared/fileTypes.ts
   - Deferred to: AI-Chat-Enhanced (AI type restructuring)

2. shared/types.ts <-> shared/backupTypes.ts
   - Nature: type-only circular dependency
   - Runtime risk: none
   - Root cause: core entities (Workspace, VaultItem, etc.) concentrated in shared/types.ts
   - Fix: extract core entities to shared/coreTypes.ts
   - Deferred to: AI-Chat-Enhanced or shared type restructuring

### Rule
- Do not attempt to resolve these cycles in current phase
- New code must not add AI-window or backup domain types to shared/types.ts
- Revisit when AI type structure is redesigned

---

## Forbidden
- No large redesigns without phase planning
- No navigation rewrites
- No unrelated architecture changes
- No block persistence (blocks are renderer-derived)
- No SkillStep model creation without dedicated phase planning
