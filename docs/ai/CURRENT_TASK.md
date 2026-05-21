---
# Current Active Phase
Phase AI-Chat-Enhanced (In Progress  Sprint 5 complete, Sprint 6 planning)

## Previous Phase
Phase Codebase Hardening  COMPLETE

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

## Current Test Baseline
- 43 test files
- 634 / 634 tests passing

## Completed Sprints

### Sprint 1  File Upload Enhancement 
- PDF, TXT, MD, DOCX, CSV parsing via fileParser
- Auto-truncation with token budget awareness
- Vision-image support gated on model capability

### Sprint 2  Slash Commands + Conversation Search 
- /clear, /save, /export, /analyze slash commands
- Full-text conversation search with highlight-and-jump

### Sprint 3  Message Bookmark / Pin 
- Bookmark/pin flags on messages table
- Filtered bookmark view

### Sprint 4  Block-based AI Output 
- AI messages are parsed into typed blocks at render time
- Block types: heading, paragraph, code, list, blockquote
- Per-block toolbar: copy, bookmark (local-only), save to Vault
- **Implementation detail**: blocks are **renderer-only**
  - Parsed from `message.content` markdown via `parseMessageBlocks()`
  - No block persistence in database
  - No `block_index` column in messages table
  - No DB schema changes, no IPC changes
  - `message.content` remains source of truth
  - Re-parsing is deterministic (stable block IDs)

### Sprint 5  Skill Candidate fallback flow 
- AI Output Block ’ "Save as Skill Candidate" button
- Saves block content to Vault via `window.workspace.vaultAddNote()`
- Stored as Vault note titled "Skill Candidate  {preview}"
- **Out of scope / deferred**:
  - No `SkillStep` model exists in codebase
  - No `skill:create` / `skill:addStep` IPC handler
  - Full "convert Vault note ’ Skill Step" flow not yet implemented
  - Manual Skill creation remains user-driven

## Current Active Work

### Sprint 6  Workspace-aware AI Context (Audit / Planning)
- Planning split recommended:
  - **6A**  Workspace Context Injection (extend `buildWorkspaceContext()`)
  - **6B**  Vault Context Retrieval (auto-suggest relevant Vault entries)
  - **6C**  Context Budget / Historical Context Awareness
- `buildWorkspaceContext()` in `shared/ai/contextBuilder.ts` is the safe extension point
- MVP should remain renderer-light
- Avoid prompt assembly growth inside `AIWorkspaceWindow.tsx`

## Deferred from Earlier Phases (still open)

- AIWorkspaceWindow hook extraction
  (useAIWorkspaceStream, useAIWorkspaceConversations)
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
   - Root cause: FileReadResult defined in shared/types.ts,
     referenced back by windowTypes.ts
   - Fix: extract FileReadResult to shared/fileTypes.ts
   - Deferred to: AI-Chat-Enhanced (AI type restructuring)

2. shared/types.ts <-> shared/backupTypes.ts
   - Nature: type-only circular dependency
   - Runtime risk: none
   - Root cause: core entities (Workspace, VaultItem, etc.)
     concentrated in shared/types.ts
   - Fix: extract core entities to shared/coreTypes.ts
   - Deferred to: AI-Chat-Enhanced or shared type restructuring

### Rule
- Do not attempt to resolve these cycles in current phase
- New code must not add AI-window or backup domain types
  to shared/types.ts
- Revisit when AI type structure is redesigned

## Remaining Phase Goals
- Workspace-aware AI context
- Vault context auto-retrieval
- Historical conversation context awareness

## Forbidden
- No large redesigns without phase planning
- No navigation rewrites
- No unrelated architecture changes
- No block persistence (blocks are renderer-derived)
- No SkillStep model creation without dedicated phase planning