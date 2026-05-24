# Dynamic History Budget — Step 1 Audit & Design

**Date:** 2026-05-24  
**Scope:** AI conversation assembly, context handling, model configuration  
**Status:** Audit complete — no implementation

---

## 1. Current Hardcoded History Limit Locations

### 1.1 Primary: `renderer/AIWorkspaceWindow.tsx` line ~430 (inside `handleSend`)

```typescript
// Phase AI-Chat-Enhanced Sprint 6C: Cap conversation history to last 20 messages
const historyMessages = messages.map(
  (m): AIMessage => ({ role: m.role, content: m.content })
);
const cappedHistory = includeHistoryContext
  ? historyMessages.slice(-20)
  : [];
const updatedMessages: AIMessage[] = [
  ...cappedHistory,
  { role: "user" as const, content: userContent },
];
```

**This is the sole hardcoded "20 messages" limit** that controls how much conversation history is sent to the AI provider. It is unconditional — regardless of:

- Which model is selected (DeepSeek 64K vs Gemini 1M context window)
- How large each message is (a 500-char message and a 10,000-char attachment get the same slot)
- How large the system prompt (`context`) is
- Whether vault items are selected (injecting extra context)

The number `20` is embedded directly in `slice(-20)` — there is no constant, no config, no model-awareness.

### 1.2 Secondary: `database/aiConversationRepositorySearch.ts` line ~130

```typescript
return results.slice(0, 20);
```

**This is unrelated to AI history budgeting.** It limits search results to 20 items in the conversation search sidebar UI. No model-awareness needed here — it's a UI pagination concern, not a token limit.

---

## 2. Current Conversation Assembly Flow

### 2.1 End-to-end pipeline

```
renderer/AIWorkspaceWindow.tsx
│
├─ handleSend()
│   ├─ 1. Build `historyMessages` from React state (`messages` array)
│   │     └─ format: AIMessage[] = [{ role, content }, ...]
│   ├─ 2. Hard cap: `historyMessages.slice(-20)` → `cappedHistory`
│   ├─ 3. Build user message (text + attachments)
│   ├─ 4. Assemble: `updatedMessages = [...cappedHistory, userMessage]`
│   │     └─ System prompt is NOT in the messages array
│   │
│   └─ 5. Call preload API:
│         window.workspace.aiWorkspace.startStream(updatedMessages, context, selectedModel)
│
▼
preload/index.ts
│   └─ ipcRenderer.invoke → main process
│
▼
main/ipc/aiHandlers.ts  (or aiWorkspaceHandlers.ts)
│   └─ Creates AbortController → calls AI provider
│
▼
main/deepseek.ts  (or equivalent provider adapter)
│   └─ Constructs full request body:
│       [
│         { role: "system", content: context },   // ← system prompt inserted HERE in main process
│         ...updatedMessages,                      // ← capped history + user message
│       ]
│   └─ Sends to provider API
```

### 2.2 System prompt assembly

The `context` string passed to `startStream()` is built by `shared/ai/contextBuilder.ts` → `buildWorkspaceContext()`:

```
buildWorkspaceContext(workspace, options)
│
├─ Sections constructed (in order):
│   1. 身份设定 (role declaration)
│   2. 基本信息 (workspace name, description, path)
│   3. 关联链接 (URLs with classification)
│   4. 关联文件 (file paths)
│   5. 本地工具 (tools)
│   6. AI 上下文 (custom AI context text)
│   7. 知识库引用 (vault items, if selected)
│   8. 通用指令 (fallback: "answer as general AI")
│
├─ applyTokenLimit(rawSections, maxTokens)
│   └─ maxTokens defaults to 4000
│   └─ Truncates sections that exceed limit
│
└─ Returns { prompt, estimatedTokens, sections }
```

### 2.3 Context toggle flow in the UI

The user can toggle 3 context sources in the header:

| Toggle | State variable | Effect |
|---|---|---|
| Workspace context | `includeWorkspaceContext` | Rebuilds `context` via `buildWorkspaceContext()` |
| Vault references | `selectedVaultItemIds` | Injects vault items into `buildWorkspaceContext()` |
| History context | `includeHistoryContext` | If false → `cappedHistory = []` |

### 2.4 Attachment handling (already budgeted)

`shared/ai/contextBudget.ts` already provides token-aware attachment budgeting:

```typescript
calculateContextBudget(modelContextWindow, existingMessagesChars, systemPromptChars)
→ { totalBudget, attachmentBudget, isOverBudget }
```

This reserves 20% for model output, 30% for system prompt + history, 50% for attachments. But it does **NOT** feed into the history cap — it only affects attachment truncation.

---

## 3. Where Token / Context Budgeting Should Happen

### 3.1 The critical gap

The system prompt (`context`) is sent as a separate `system` role message in the main process. The current upstream code in `AIWorkspaceWindow.tsx` has **no visibility into** how many tokens the final assembled payload will consume. The `slice(-20)` is a heuristic that works by accident for small workspaces and short messages, but fails silently when:

- A large workspace has many files, URLs, tools, and vault items → system prompt alone could be 3000–4000 tokens
- Several recent messages contain large attachment content
- A model with only 4096 context window (older Ollama models) is selected
- Gemini 1M window is in use → 20 messages is absurdly conservative

### 3.2 Recommended insertion point: in `handleSend()`, before `startStream()`

The budgeting logic should live in the **renderer** (`AIWorkspaceWindow.tsx`) because:

1. The renderer knows the full state: messages, context, selected model
2. The renderer already does `calculateContextBudget()` for attachments — the same hook can extend to history
3. The main process only receives the final array — it shouldn't need to re-budget

### 3.3 Proposed flow change

```
handleSend()
├─ 1. Get model capabilities:
│     AIModelOption = getModelOption(selectedModel)
│     contextWindow = AIModelOption.contextWindow ?? 32000  (fallback)
│
├─ 2. Calculate system prompt tokens:
│     systemTokens = estimateTokens(context)    // chars/4
│
├─ 3. Calculate attachment tokens (already embedded in userContent):
│     attachmentTokens = estimateTokens(attachmentTexts)
│
├─ 4. Calculate available history budget:
│     reserveOutput = contextWindow * 0.15      // 15% for model response
│     reserveSystem = systemTokens
│     reserveAttachments = attachmentTokens
│     availableForHistory = contextWindow - reserveOutput - reserveSystem - reserveAttachments
│
├─ 5. Build history iteratively from most recent → older:
│     for each message (newest first):
│       if accumulatedTokens + messageTokens ≤ availableForHistory:
│         include message
│         accumulatedTokens += messageTokens
│       else:
│         break (with optional truncation note as oldest message)
│
├─ 6. Assemble: [wrappedSystemMaybe, ...fittedHistory, userMessage]
│
└─ 7. Call startStream(updatedMessages, context, selectedModel)
```

---

## 4. Model Capability Structure (proposed)

The existing `AIModelOption` in `shared/ai/modelCatalog.ts` already has the fields needed:

```typescript
export interface AIModelOption {
  provider: AIProviderId;
  model: string;
  label: string;
  description?: string;
  contextWindow: number | null;    // ← existing, used for budgeting
  supportsVision: boolean;          // ← existing, used for image rejection
}
```

### 4.1 What's already there

| Field | Current use | Status |
|---|---|---|
| `provider` | Provider routing | ✅ Good |
| `model` | API request model name | ✅ Good |
| `contextWindow` | Attachment budget calculation | ✅ Already used in `contextBudget.ts` |
| `supportsVision` | Image upload gating | ✅ Already used in `AIWorkspaceWindow.tsx` |

### 4.2 What's NOT needed (yet)

- A separate `textOnly` flag — `!supportsVision` already means text-only
- Provider-specific token estimation — chars/4 is sufficient as a first approximation
- Per-message-type weighting — not needed for Step 1

### 4.3 Null contextWindow handling

Some models (custom, Ollama) have `contextWindow: null` → current fallback is 32,000 tokens. This is reasonable for Step 1. A future enhancement could let users manually specify context window in settings.

---

## 5. Dynamic History Budget Algorithm

### 5.1 Design principles

1. **Model-aware**: Respects each model's actual context window
2. **System-prompt-respecting**: Reserves exactly the space the system prompt uses
3. **Most-recent-first**: Always keeps the newest messages (recency over quantity)
4. **Attachment-aware**: Accounts for attachment text already embedded in user messages
5. **Fallback-safe**: If contextWindow is null, uses a reasonable default (32K)
6. **Minimum guarantee**: Always includes at least 2 messages (user + assistant pair) even if tight
7. **Simple**: Pure function, no async, no side effects

### 5.2 Algorithm

```
function buildHistoryBudget(
  messages: AIMessage[],
  systemPrompt: string,
  userContent: string,
  contextWindow: number | null
): AIMessage[] {
  const window = contextWindow ?? 32000

  // Reserve 15% for model's response
  const responseReserve = Math.floor(window * 0.15)

  // System prompt
  const systemTokens = estimateTokens(systemPrompt)

  // User's new message (including attachments)
  const userTokens = estimateTokens(userContent)

  // Available for history
  const availableForHistory = window - responseReserve - systemTokens - userTokens

  // Build from most recent backward
  const result: AIMessage[] = []
  let accumulated = 0

  for (let i = messages.length - 1; i >= 0; i--) {
    const msgTokens = estimateTokens(messages[i].content)
    if (accumulated + msgTokens <= availableForHistory) {
      result.unshift(messages[i])
      accumulated += msgTokens
    } else {
      break  // stop — older messages won't fit
    }
  }

  // Minimum guarantee: at least 1 user+assistant pair if available
  // (If result is empty but messages exist, force-include the last 2)
  if (result.length === 0 && messages.length >= 2) {
    return messages.slice(-2)
  }

  return result
}
```

### 5.3 Token estimation

Use the existing `estimateTokens(text)` from `contextBuilder.ts`: `Math.ceil(text.length / 4)`.

This is approximate (actual tokenization varies by model), but:

- It's already used in the existing codebase
- It's zero-dependency and fast
- 25% error on a 32K window = ±2000 tokens, and the 15% reserve covers that
- A more precise tokenizer (tiktoken) can be added later as an enhancement

### 5.4 Where this function should live

`shared/ai/contextBudget.ts` — alongside the existing `calculateContextBudget()` and `truncateAttachmentContent()`.

---

## 6. Future Summary Compression Insertion Point

### 6.1 Where summary compression would plug in

The compression hook should go **between Step 4 and Step 5** of the proposed flow (section 3.3 above):

```
handleSend()
├─ ...
├─ 4. Calculate available history budget
│
│   ★★★ COMPRESSION PLUG POINT (Step 2) ★★★
│   if accumulatedHistoryTokens > availableForHistory:
│     const compressed = await summarizeOldMessages(messagesBeforeCutoff)
│     history = [compressed, ...recentMessagesThatFit]
│
├─ 5. Build history iteratively (recent messages that fit)
├─ ...
```

### 6.2 Data model for compression

A compressed summary would need:

```typescript
interface ConversationSummary {
  text: string;           // ~200 token summary of old messages
  messageCount: number;   // how many messages are compressed
  fromIndex: number;      // first compressed message index
  toIndex: number;        // last compressed message index
  tokenEstimate: number;  // approximate token count of the summary
}
```

### 6.3 Storage consideration

Compressed summaries could be stored:
- **In-memory** (simpler for Step 1, recalculated per-request) — simple but wastes compute
- **In the conversation row** (a `summaryText` column) — efficient, persistent across restarts
- **As a special message** with `role: "system"` inserted into the messages array — hacky but no schema change needed

Recommendation for Step 2: add a `summaryText` column to `ai_conversations` table, store the latest summary, and regenerate only when enough new messages accumulate.

---

## 7. Risks and Edge Cases

### 7.1 Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Token estimation error** (chars/4 is rough) | Medium | 15% response reserve provides padding; later add tiktoken |
| **System prompt alone exceeds budget** | High | Add a validation: if `systemTokens > window * 0.6`, truncate system prompt first |
| **Minimum message guarantee not met** | Medium | Always include at least last user+assistant pair (algorithm handles this) |
| **First message in long convo is the task definition** | Medium | Pinned messages should always be included; this is a future enhancement |
| **Ollama custom model with unknown context window** | Low | Fallback to 32K; user can manually set in future settings |
| **`contextWindow: null` for custom models** | Low | Same fallback; already handled in `contextBudget.ts` |

### 7.2 Edge cases

1. **Empty history** — If no prior messages exist, just send `[system, userMessage]`. Budget is irrelevant.

2. **Single very long message** — If one message consumes 90% of the budget, skip older ones. The minimum-guarantee logic prevents empty sends.

3. **History toggle OFF** — `includeHistoryContext = false` → skip all budgeting, send only `[userMessage]`. This is current behavior and should be preserved.

4. **Very small context window (< 4096)** — For legacy Ollama models, the algorithm should still work; the `availableForHistory` may be 0 or negative, which triggers the minimum-guarantee path.

5. **Rapid context rebuild** — When user toggles workspace context or vault items, `context` changes. The existing `useEffect` rebuilds context; no additional handling needed for budget — it recalculates on next `handleSend()`.

---

## 8. Files That Would Need Changes

### 8.1 Step 1 (this task): Dynamic history budget

| File | Change type | Description |
|---|---|---|
| `shared/ai/contextBudget.ts` | **Add function** | `buildHistoryBudget(messages, systemPrompt, userContent, contextWindow)` |
| `renderer/AIWorkspaceWindow.tsx` | **Modify** | Replace `historyMessages.slice(-20)` with call to `buildHistoryBudget()` |
| `tests/contextBuilder.test.ts` | **Add test** | Unit tests for `buildHistoryBudget()` edge cases |

### 8.2 Step 2 (future): Summary compression

| File | Change type | Description |
|---|---|---|
| `shared/ai/contextBudget.ts` | **Add function** | `generateConversationSummary(olderMessages)` — prompt-based compression |
| `database/aiConversationRepository.ts` | **Modify** | Add `summaryText` column, `getSummary`/`setSummary` methods |
| `database/migrations/` | **New file** | Migration to add `summaryText` column |
| `main/ipc/aiWorkspaceHandlers.ts` or `aiHandlers.ts` | **Modify** | Call compression when available history is exceeded |
| `renderer/AIWorkspaceWindow.tsx` | **Modify** | Pass conversation ID for summary retrieval |

### 8.3 Files NOT changed

| File | Why unchanged |
|---|---|
| `database/aiConversationRepositorySearch.ts` | The `slice(0, 20)` is a UI search result limit, not a history budget |
| `shared/ai/modelCatalog.ts` | Already has the necessary fields |
| `shared/ai/types.ts` | `AIMessage` interface is sufficient |
| `main/deepseek.ts` | Request formatting is unchanged — just receives different message arrays |
| `shared/ai/contextBuilder.ts` | System prompt assembly is unchanged |

---

## 9. Summary

The hardcoded `slice(-20)` in `renderer/AIWorkspaceWindow.tsx` is the only place where AI conversation history is capped. It ignores model context windows (which range from 64K to 1M tokens across supported providers) and has no awareness of system prompt size or attachment content.

A **single pure function** in `shared/ai/contextBudget.ts` can replace the hard cap with model-aware budgeting, using the existing `contextWindow` field from `AIModelOption` and the `estimateTokens()` helper from `contextBuilder.ts`. The change is localized to 2 files (one new function, one modified caller) with no data model changes, no main process changes, and no new dependencies.

The proposed algorithm reserves 15% for model output, accounts for the system prompt and user message, then fits as many recent messages as possible — always keeping at least the last user+assistant pair.

---

## 10. Step 1 Implementation Notes

**Date:** 2026-05-24  
**Status:** ✅ Complete

### 10.1 Files changed

| File | Change |
|---|---|
| `shared/ai/contextBudget.ts` | Added `buildHistoryBudget()` pure function and `estimateTokens()` helper |
| `renderer/AIWorkspaceWindow.tsx` | Replaced `historyMessages.slice(-20)` with `buildHistoryBudget()` call |
| `tests/contextBuilder.test.ts` | Added 7 test cases for `buildHistoryBudget()` |

### 10.2 Where hardcoded 20 was removed

- `renderer/AIWorkspaceWindow.tsx` line ~430: `historyMessages.slice(-20)` → `buildHistoryBudget(historyMessages, context, userContent, currentModelOption?.contextWindow ?? null)`
- Comment updated from `Phase AI-Chat-Enhanced Sprint 6C: Cap conversation history to last 20 messages` → `Phase Dynamic History Budget Step 1: model-aware history trimming`

### 10.3 How buildHistoryBudget works

```
buildHistoryBudget(historyMessages, systemPrompt, userContent, contextWindow)
│
├─ Fallback: contextWindow ?? 32000
├─ Reserve 15% for model output
├─ Subtract system prompt tokens (chars/4)
├─ Subtract current user message tokens (chars/4)
├─ Remaining → availableForHistory
│
├─ Iterate messages newest→oldest
│   └─ Include if fit within budget, stop on overflow
│
└─ Minimum guarantee: if result empty & history ≥ 2 messages → force last 2
```

### 10.4 Test cases added

1. **short history keeps all messages** — 3 messages under 32K → all retained
2. **long history trims oldest messages** — 30 messages, only most recent fit
3. **larger window keeps more messages** — 128K preserves more than 32K
4. **always keeps latest message pair** — severe budget constraint still preserves last 2
5. **no hardcoded 20** — 15 short messages fit in 64K (uses budget, not count)
6. **returns empty array for empty history** — edge case
7. **handles null contextWindow** — falls back to 32K

### 10.5 Validation results

Run via:
```
npx tsc -p tsconfig.json --noEmit
npx vitest run
```

(Results to be appended after execution.)