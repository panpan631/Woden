---
# Current Active Phase

Phase Foundation-Hardening (In Progress)

## Previous Phases
Phase Codebase Hardening - COMPLETE
Phase AI-Chat-Enhanced - COMPLETE

## Current Test Baseline
- 44 test files
- 642 / 642 tests passing

## Hardening Achievements
- Deleted AiChatPage.tsx (731 lines dead code)
- App.tsx: 508 -> 400 lines (6 components extracted)
- AIWorkspaceWindow.tsx: 1388 -> 914 lines (11 components extracted)
- aiConversationRepository.ts: 1105 -> 434 lines (8 helper modules)
- Deleted getEntryPath chain (dead code)
- Deleted getChatHistory/saveChatHistory dead API surface
- Knip cleanup: dead exports, dead file, unused devDependency
- Partial circular dependency cleanup in shared types
- Module Boundary Rules documented

## Current Active Sprint

Sprint 2 - Backup/Restore UX + overwrite restore safety [NEXT]

## Completed

- Phase Codebase Hardening [DONE]
- Phase AI-Chat-Enhanced [DONE]
- Foundation-Hardening Sprint 1 - Renderer Error Boundary [DONE]

---

## Foundation-Hardening Status

### Sprint 1 - Renderer Error Boundary [DONE] COMPLETE
- Global AppErrorBoundary added
- Mounted in renderer/main.tsx
- AppErrorBoundary tests added
- No IPC/preload/main/database changes

### Sprint 2 - Backup/Restore UX + overwrite restore safety [NEXT]
- Manual backup export UI
- Restore preview reliability
- Overwrite restore must replace all current local Woden data
- Strong warning before overwrite
- Backup-before-restore guardrail
- Fix workspace-scoped conversation clearing bug

### Sprint 3 - Database Migration Framework
- Schema versioning
- Numbered migrations
- Upgrade-path tests

---

## Productization Order (after Foundation-Hardening)

1. UI-Polish
2. Full Product QA
3. Windows Packaging
4. Local Beta Testing
5. macOS Packaging
6. Skill-Validator
7. Skill-3 - Natural Language Skill Builder
8. Skill-4 - Skill Safety Layer
9. Skill-5 - Multi-Skill Ecosystem
10. Woden-Store
11. MCP-Plugin
12. Task-Agent 6A / 6B
13. Memory-Intelligence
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
- Current Skill Hub content still reflects early product-thinking framework
- Do not rewrite Skill Center content before Skill architecture redesign
- Packaging should happen after UI-Polish and Full Product QA, not before
- macOS packaging is deferred until Mac hardware is available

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
