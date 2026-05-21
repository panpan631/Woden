---
# Phase AI-Chat-Enhanced

## Phase Goal
Upgrade Woden AI conversation from a basic chat tool into a
knowledge consolidation and workflow engine.

## Status
Pending — starts after hardening-v1 tag

## Test Baseline at Phase Start
- 41 test files
- 600 / 600 tests passing

---

## Feature Modules

### Tier 1 — Core Experience (MVP)

#### 1. File Upload Enhancement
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

#### 2. Slash Commands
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

#### 3. Conversation Search
Search across all conversations and messages.

Features:
- Full text search
- Title search
- Message content search
- Highlight and jump to matching message

#### 4. Message Bookmark / Pin
Bookmark individual AI messages for later reference.

Features:
- Bookmark a single message
- Pin important messages to top of conversation
- Bookmarked messages view / filter

---

### Tier 2 — Differentiation Features

#### 5. Block-based AI Output
AI responses are split into independent blocks.

Each block can be:
- Copied individually
- Bookmarked
- Saved to Knowledge Vault
- Converted to a Skill step

#### 6. AI -> Vault -> Skill Flow
Connect the three core systems of Woden into one workflow.

Flow:
AI Output
  -> Save to Knowledge Vault (one click)
  -> Convert Vault entry to Skill
  -> Skill executes with Vault context injected

This is Woden's core differentiator: turning AI output into
reusable workflows.

#### 7. Workspace-aware AI Context
AI conversation automatically knows current workspace context.

Features:
- Auto-inject current workspace information
- Auto-reference relevant Vault entries
- Historical conversation context awareness
- User controls what context is included

---

## Execution Order

### Sprint 1 — File Upload Enhancement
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

### Sprint 2 — Slash Commands + Conversation Search
New files:
- renderer/components/ai/workspace/AIWorkspaceSlashMenu.tsx
- renderer/hooks/useSlashCommands.ts
- renderer/hooks/useConversationSearch.ts

### Sprint 3 — Message Bookmark / Pin
Database changes:
- messages table: add is_bookmarked (0/1), is_pinned (0/1)

New files:
- renderer/components/ai/workspace/AIWorkspaceBookmarks.tsx

### Sprint 4 — Block-based AI Output
New files:
- renderer/components/ai/blocks/AIOutputBlock.tsx
- renderer/components/ai/blocks/AIBlockToolbar.tsx

Database changes:
- messages table: add block_index (number)

### Sprint 5 — AI -> Vault -> Skill Flow
Extend existing:
- shared/skills/vaultContext.ts
- renderer/components/ai/workspace/AIWorkspaceMessageList.tsx

### Sprint 6 — Workspace-aware AI Context
Extend existing:
- main/services/ai/context.ts
- renderer/components/ai/workspace/AIWorkspaceHeader.tsx

---

## Architecture Impact

### New files
- main/services/ai/contextBudget.ts
- database/messageBookmarkRepository.ts
- renderer/components/ai/blocks/
- renderer/hooks/useSlashCommands.ts
- renderer/hooks/useConversationSearch.ts

### Modified files
- shared/ai/modelCatalog.ts — add contextWindow field per model
- AIWorkspaceWindow.tsx — integrate new feature entry points
- aiConversationRepository.ts — bookmark and pin fields
- AIWorkspaceComposer.tsx — file upload UI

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
- [ ] Feature works end-to-end
- [ ] TypeScript clean (both tsconfig)
- [ ] All existing tests pass
- [ ] New tests added for new logic
- [ ] No new circular dependencies
- [ ] No file exceeds size limit without exception doc
- [ ] Committed and pushed

---

## Deferred to Next Phase

The following are out of scope for AI-Chat-Enhanced:
- Multi-model review chain (saved for future phase)
- UI visual overhaul (Phase UI-Overhaul)
- Voice input
- Real-time collaboration

---

## Phase Completion Tag
hardening-v1 -> ai-chat-enhanced-v1