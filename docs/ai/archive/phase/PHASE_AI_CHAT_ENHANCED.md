---
# Phase AI-Chat-Enhanced

## Phase Goal
Upgrade Woden AI conversation from a basic chat tool into a
knowledge consolidation and workflow engine.

## Status
**Complete** — All 6 Sprints delivered (Sprint 1-6). Phase awaiting final sign-off.

## Test Baseline at Phase Start
- 41 test files
- 600 / 600 tests passing

## Current Test Baseline
- 43 test files
- 634 / 634 tests passing

---

## Feature Modules

### Tier 1 — Core Experience (MVP)

#### 1. File Upload Enhancement ✅
Support dragging or clicking to upload files into AI conversation.
File content is parsed and injected into context.

Supported formats:
- PDF
- TXT / MD
- DOCX
- CSV / XLSX
- PPTX
- Images (jpg / png / gif / webp)

Rules:
- No hardcoded file size limit
- File content parsed to text by Woden
- Context budget calculated dynamically per model context window
- If parsed content exceeds context budget: auto-truncate + notify user
- If file cannot be parsed: show friendly error, do not crash
- Images only sent to models that support vision
- If model does not support vision: notify user

#### 2. Slash Commands ✅
Type / in the input box to open a command menu.

Commands:
- /clear — clear current conversation
- /save — save conversation to Knowledge Vault
- /export — export conversation
- /analyze — analyze selected content

Rules:
- Keyboard navigation to select commands
- Commands execute immediately on selection or Enter
- Unknown slash input falls back to normal text

#### 3. Conversation Search ✅
Search across all conversations and messages.

Features:
- Full text search
- Title search
- Message content search
- Highlight and jump to matching message

#### 4. Message Bookmark / Pin ✅
Bookmark individual AI messages for later reference.

Features:
- Bookmark a single message
- Pin important messages to top of conversation
- Bookmarked messages view / filter

---

### Tier 2 — Differentiation Features

#### 5. Block-based AI Output ✅
AI responses are split into independent blocks.

Each block can be:
- Copied individually
- Bookmarked (renderer-local, non-persisted)
- Saved to Knowledge Vault
- Saved as Skill Candidate (→ Vault note)

**Actual implementation (Sprint 4)**:
- Blocks are **renderer-only** — parsed from `message.content` markdown
  at render time via `parseMessageBlocks()` in
  `renderer/components/ai/blocks/messageBlocks.ts`
- Block types: heading, paragraph, code, list, blockquote
- Stable render-time block IDs (`block-0`, `block-1`, …)
- **No database persistence**:
  - No `block_index` column in messages table
  - No block storage table
  - No structured block persistence of any kind
  - No DB schema changes
  - No IPC changes
- `message.content` remains the single source of truth
- Re-parsing is deterministic — same input always produces same blocks

**What was NOT implemented (by design)**:
- Database block storage
- Block-level indexing for search
- Structured block serialization beyond markdown content
- Any main-process block awareness

#### 6. AI → Vault → Skill Flow ✅ (partial)
Connect the three core systems of Woden into one workflow.

**Currently implemented flow**:
AI Output Block
  → "Save as Skill Candidate" button in `AIBlockToolbar`
  → Saves block content to Vault via `window.workspace.vaultAddNote()`
  → Stored as Vault note titled `"Skill Candidate — {preview}"`

This is Woden's core differentiator: turning AI output into
reusable workflows.

**What is deferred**:
- No `SkillStep` model exists in the codebase
- No `skill:create` or `skill:addStep` IPC handler
- Full "append Vault note to Skill as a step" flow is **not yet implemented**
- Manual Skill creation from Vault entries remains user-driven
- Skill-step conversion requires dedicated IPC/model work in a future phase

#### 7. Workspace-aware AI Context ✅ (Sprint 6 — complete)
AI conversation context controls with user-facing toggles.

**Sprint 6 delivered: 6A + 6B + simplified 6C**

| Sprint | Scope | Status |
|--------|-------|--------|
| **6A** | Workspace Context Toggle | ✅ |
| **6B** | Vault Context Toggle | ✅ |
| **6C** | Conversation History Cap (simplified) | ✅ |

**6A — Workspace Context Toggle:**
- `includeWorkspaceContext` state in `AIWorkspaceWindow.tsx` (default: true)
- When disabled, context is cleared to empty string; pipeline shape preserved
- When enabled, `buildWorkspaceContext()` called as normal
- Toggle UI in `AIWorkspaceHeader.tsx` lightweight dropdown

**6B — Vault Context Toggle:**
- `includeVaultContext` state in `AIWorkspaceWindow.tsx` (default: false)
- Uses **existing** `includeVaultDocuments` option on `buildWorkspaceContext`
- No new IPC, no contextBuilder modification
- Full pipeline (preload → IPC → vault fetch) already supported `includeVaultDocuments`
- Conservative implementation — no semantic search, no relevance ranking

**6C simplified — Conversation History Cap:**
- `includeHistoryContext` state (default: true)
- When enabled: last 20 historical messages + current user message
- When disabled: current user message only
- Cap applied at stream input assembly only; no token-based truncation
- User message and attachments always included regardless of cap

**Architecture decisions (Sprint 6):**
- All toggle state is session-only, UI-level in `AIWorkspaceWindow.tsx`
- No persistence to database, settings, or localStorage
- No new IPC channels or preload methods
- No changes to `shared/ai/contextBuilder.ts` or `main/services/ai/context.ts`
- Prompt assembly remains in main process; renderer only selects options
- Below 400-line threshold for AIWorkspaceHeader — no component extraction needed

**Files modified:**
- `renderer/AIWorkspaceWindow.tsx` — +30 lines
- `renderer/components/ai/workspace/AIWorkspaceHeader.tsx` — +95 lines

**Out of scope for Sprint 6 (deferred):**
- Unified token budget system
- Semantic / embedding-based Vault retrieval
- Prompt assembly architecture rewrite
- Large context settings panel
- Any changes to `main/services/ai/context.ts` session manager
- Any new database schema
- Persisting context toggle state
- Final prompt assembly in renderer

---

## Execution Order

### Sprint 1 — File Upload Enhancement ✅
New files:
- main/services/fileParser/ (extend existing)
- main/services/ai/contextBudget.ts
- renderer/components/ai/workspace/AIWorkspaceComposer (extend)

Database:
- New table: file_attachments
  - id
  - message_id
  - filename
  - file_type
  - content (parsed text)
  - token_count
  - created_at

### Sprint 2 — Slash Commands + Conversation Search ✅
New files:
- renderer/components/ai/workspace/AIWorkspaceSlashMenu.tsx
- renderer/hooks/useSlashCommands.ts
- renderer/hooks/useConversationSearch.ts

### Sprint 3 — Message Bookmark / Pin ✅
Database changes:
- messages table: add is_bookmarked (0/1), is_pinned (0/1)

New files:
- renderer/components/ai/workspace/AIWorkspaceBookmarks.tsx

### Sprint 4 — Block-based AI Output ✅
Actual new files:
- renderer/components/ai/blocks/messageBlocks.ts (parseMessageBlocks)
- renderer/components/ai/blocks/AIOutputBlock.tsx
- renderer/components/ai/blocks/AIBlockToolbar.tsx
- tests/messageBlocks.test.ts

**No database changes.** Blocks are parsed from markdown at render time
only. No `block_index` column, no block persistence tables.

### Sprint 5 — AI → Vault → Skill Flow ✅ (partial)
Extend existing:
- renderer/components/ai/blocks/AIBlockToolbar.tsx
  (added "Save as Skill Candidate" button → vaultAddNote)

**No new IPC handlers, no SkillStep model.**

### Sprint 6 — Workspace-aware AI Context ✅
Extend existing:
- renderer/AIWorkspaceWindow.tsx — state, wiring, history cap
- renderer/components/ai/workspace/AIWorkspaceHeader.tsx — context dropdown UI

**No new files. No IPC changes. No DB changes.**
**Vault toggle reuses existing `includeVaultDocuments` pipeline — fully supported.**

---

## Architecture Impact

### New files (actual, post-Sprint-6)
- main/services/ai/contextBudget.ts
- database/messageBookmarkRepository.ts
- renderer/components/ai/blocks/
- renderer/hooks/useSlashCommands.ts
- renderer/hooks/useConversationSearch.ts

### Modified files
- shared/ai/modelCatalog.ts — add contextWindow field per model
- AIWorkspaceWindow.tsx — integrate all feature entry points, context toggles, history cap
- aiConversationRepository.ts — bookmark and pin fields
- AIWorkspaceComposer.tsx — file upload UI
- AIWorkspaceHeader.tsx — context toggle dropdown UI

### Do NOT modify
- Existing IPC contracts (only add new, never change existing)
- Existing conversation flow
- Existing Vault / Skill logic
- preload/index.ts structure (only append)

---

## Model Context Window Configuration

Add contextWindow field to shared/ai/modelCatalog.ts:

| Model | Context Window |
|---|---|
| gpt-4o | 128000 |
| gpt-4-turbo | 128000 |
| gpt-3.5-turbo | 16000 |
| claude-sonnet | 200000 |
| claude-opus | 200000 |
| deepseek-v3 | 64000 |
| gemini-1.5-pro | 1000000 |

Context budget rule:
- File content may use up to 50% of model context window
- Remaining 50% reserved for conversation history and system prompt
- If file content exceeds budget: truncate with notice to user

---

## File Parsing Strategy

| Format | Parser | Notes |
|---|---|---|
| TXT / MD | Native read | Direct text |
| PDF | pdf-parse or pdfjs | Extract text only |
| DOCX | mammoth | Extract text only |
| CSV | papaparse | Convert to readable table |
| XLSX | xlsx (SheetJS) | Convert sheets to text table |
| PPTX | pptx parser | Extract slide text |
| Images | Send as base64 | Vision-capable models only |

---

## Constraints (Inherited from Hardening)

- Do not change existing IPC contracts
- Do not change existing UX behavior
- Test count must stay same or increase
- Commit after every Sprint with verification
- Every new file must follow Module Boundary Rules
- No file may exceed size limits without documented exception
- Renderer must not access database directly
- All AI calls must go through AIClient in main/services/ai/

---

## Acceptance Criteria per Sprint

Each Sprint is complete when:
- [x] Feature works end-to-end
- [x] TypeScript clean (both tsconfig)
- [x] All existing tests pass
- [x] New tests added for new logic
- [x] No new circular dependencies
- [x] No file exceeds size limit without exception doc
- [x] Committed and pushed

---

## Deferred to Next Phase

The following are out of scope for AI-Chat-Enhanced:
- Multi-model review chain (saved for future phase)
- UI visual overhaul (Phase UI-Overhaul)
- Voice input
- Real-time collaboration
- Unified token budget system
- Semantic / embedding-based Vault retrieval
- Prompt assembly architecture rewrite
- SkillStep model + full AI→Vault→Skill pipeline
- Context toggle state persistence

---

## Phase Completion Tag
hardening-v1 → ai-chat-enhanced-v1

## Implementation Corrections (post-Sprint-6 sync)

### Sprint 4 correction
- Original spec assumed `block_index` column + structured block persistence.
  **Actual**: blocks are renderer-only, parsed from markdown, zero persistence.
- No DB schema changes were made for block storage.
- No IPC changes were made for block transport.

### Sprint 5 correction
- Original spec implied full "AI → Vault → Skill" pipeline with automated
  Skill-step creation. **Actual**: only the first leg is implemented —
  block content is saved as a Vault "Skill Candidate" note.
- `SkillStep` model does not exist. `skill:create`/`skill:addStep` IPC
  handlers do not exist. Full pipeline deferred to future phase.

### Sprint 6 correction
- Original spec discussed "context budget / historical" (6C) as a broader
  token-budget feature. **Actual**: simplified to a fixed 20-message history
  cap with toggle, no token-based truncation.
- 6B was scoped conservatively: reuse existing `includeVaultDocuments` option,
  no semantic search or relevance ranking. The pipeline already supported this
  — zero new main-process code was needed.
- No unified token budget system was implemented.