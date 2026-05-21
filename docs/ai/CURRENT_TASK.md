---
# Current Active Phase
Phase AI-Chat-Enhanced (Pending)

## Previous Phase
Phase Codebase Hardening  COMPLETE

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
- 41 test files
- 600 / 600 tests passing

## Deferred to AI-Chat-Enhanced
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

## Next Phase Goals
- File upload enhancement (PDF, TXT, MD, DOCX, CSV, images)
- Slash Commands (/clear /export /save /analyze)
- Message pin / favorite
- Conversation search
- Block-based AI Output
- AI -> Vault -> Skill flow
- Workspace-aware AI context

## Forbidden
- No large redesigns without phase planning
- No navigation rewrites
- No unrelated architecture changes