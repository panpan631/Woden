---
# Current Active Phase

Phase 记忆与技能飞轮 (Entering from Official Skill Registry & Skill Center Stabilization)

## Completed Phases
Phase Codebase Hardening - COMPLETE
Phase AI-Chat-Enhanced - COMPLETE
Phase Foundation-Hardening - COMPLETE
Phase UI-Polish - COMPLETE
Phase Official Skill Registry & Skill Center Stabilization - COMPLETE

## Current Test Baseline
- 51 files / 703 tests passing
- `npm run build` passes

## Engineering Health Check (2026-05-23)

- **Circular dependency check (Madge)**: passed — no circular dependencies detected.
- **Dead-code scan (Knip)**: completed. Unused files, exports, and dependencies were reported, but many are likely dynamic-import, runtime, or future-phase false positives. No cleanup is performed in this phase.
- **Cleanup is deferred** — do not delete platform scanners (`main/platform/windows/appScanner.ts`, `main/platform/macos/appScanner.ts`, `main/platform/linux/appScanner.ts`) or skill/vault future hooks.
- **`createVaultNoteFromSkillResult`** is relevant to the upcoming "记忆与技能飞轮" phase; do not remove.

---

## Official Skill Registry & Skill Center Status (Completed)

- Official Skill registry (`shared/skills/builtins/index.ts`) is the single source of truth
- Skill Center UI: clean launcher surface, wide horizontal launcher cards, whole-card click
- Category badge / filter UI removed from visible launcher
- Each official skill lives in its own file under `shared/skills/builtins/`
- Skill Center, IPC handlers, and execution engine all read from the official registry
- Database is NOT the source of truth for official skill definitions (may store user/custom state later)
- Current official skill: `产品思考框架` (pmThinkingHub)
- Future direction: local official skills first → remote updates later → Store/marketplace deferred
- Vault note content limit: 500KB; file uploads not blocked by note limit; file text follows fileParser rules
- UI preview remains display-only (5k preview truncation is presentation-layer only)
- Security baseline: webSecurity enabled; deeper IPC/path/sandbox hardening deferred

---

## UI-Polish Status (Completed)

- WorkspaceCard 交互重设计
- AI Chat 布局稳定化
- Knowledge Vault 重建
- Knowledge Vault note/link 添加流程稳定化
- WorkspaceFormDialog 层级/焦点修复
- 手动 Knowledge Vault 引用（AI Workspace）
- 批量删除支持
- 重复启动 Toast 防护
- useCopyFeedback 提取

---

## 当前 Knowledge Vault 架构位

SafeTaskSpec Normalizer v0 must follow the Woden Runtime Philosophy in Woden_Project_Context.md.

### 稳定
- Note 创建/编辑
- Link 创建
- 批量删除
- 手动 AI 引用

### 当前限制
- 50k parser 截断上限（fileParser.ts 在保存前截断）
- 5k UI 预览截断上限（仅表现层）
- 500-char AI 注入摘要（contextBuilder.ts）
- 无语义检索
- 无 chunking
- 无 workspace-aware ranking

### 架构定位
- 「手动引用 + 摘要注入」
- 非「完整语义记忆系统」
- 无 vector search，无 embedding-based retrieval

---

## Runtime Mapper v0 — Completed

Runtime Mapper v0 (`shared/runtimeMapper.ts`) compiles a normalized SafeTaskSpec into a deterministic, deeply frozen RuntimePlan. This completes the core Runtime Kernel protocol pipeline.

### Stable Runtime Kernel Layers

The following Runtime Kernel layers are stable in v0:

| Layer | File | Status |
|---|---|---|
| SafeTaskSpec | `shared/safeTaskSpec.ts` | ✅ Stable |
| SafeTaskSpec Parser | `shared/safeTaskSpecParser.ts` | ✅ Stable |
| SafeTaskSpec Normalizer | `shared/safeTaskSpecNormalizer.ts` | ✅ Stable |
| Runtime Mapper | `shared/runtimeMapper.ts` | ✅ Stable |
| RuntimePlan | `shared/runtimePlan.ts` | ✅ Stable |

### Protocol Design Properties

- **RuntimePlan is now the deterministic protocol compiler output.** It is the single authoritative representation of task execution intent.
- **Execution must later consume RuntimePlan only.** No other form (raw spec, AI prompt, parsed JSON) should be used at execution time.
- **RuntimePlan must not include:** prompt text, AI reasoning, scripts, commands, UI fields, IPC payloads, filesystem metadata, execution results, or timestamps.
- **Repair policy is placeholder-only in v0** and must not enable retry/rollback yet.
- **Runtime Mapper v0 is not wired to UI, IPC, or execution yet.**

### Runtime Kernel Layer Dependency Graph

```
AI Response Text
    ↓
SafeTaskSpec Parser          (parseSafeTaskSpecJson)
    ↓
SafeTaskSpec Normalizer      (normalizeSafeTaskSpec)
    ↓
Runtime Mapper               (mapSafeTaskSpecToRuntimePlan)
    ↓
RuntimePlan                  (deep frozen, immutable)
    ↓
[Future: Execution Layer]    (consumes RuntimePlan only)
```

---

## 下一阶段：记忆与技能飞轮

### 近期优先事项
1. Dialog 替换向导
2. AI 工作台引用选择器完善
3. 显示参考了哪条记录
4. Skill 执行结果自动入库
5. AI 输出一键沉淀优化
6. 知识库内容一键转 Skill

### Planned Memory Improvements
- 深度引用模式（完整文档替代摘要）
- 引用内容预算控制
- Chunked retrieval
- Semantic vault search

---

## Completed AI-Chat-Enhanced Sprints (historical)

### Sprint 1 - File Upload Enhancement [DONE]
- PDF, TXT, MD, DOCX, CSV parsing via fileParser
- Auto-truncation with token budget awareness

### Sprint 2 - Slash Commands + Conversation Search [DONE]
- /clear, /save, /export, /analyze slash commands
- Full-text conversation search with highlight-and-jump

### Sprint 3 - Message Bookmark / Pin [DONE]
- Bookmark/pin flags on messages table
- Filtered bookmark view

### Sprint 4 - Block-based AI Output [DONE]
- AI messages parsed into typed blocks at render time
- Block types: heading, paragraph, code, list, blockquote
- Per-block toolbar: copy, bookmark (local-only), save to Vault
- Implementation: renderer-only, no DB persistence, message.content remains source of truth

### Sprint 5 - Skill Candidate fallback flow [DONE]
- AI Output Block: Save as Skill Candidate button
- Saves block content to Vault

---

## Productization Order (after 记忆与技能飞轮)

1. Foundation-Hardening — 基础加固
2. Skill-Validator — Agent Guardrails
3. Skill-3 — Natural Language Skill Builder (remote official skill updates)
4. Woden-Store — 技能市场 (deferred, not now)
5. MCP-Plugin — MCP 插件系统
6. v1.0 Release Preparation

---

## Deferred Notes

- Knowledge graph is explicitly deferred; first memory implementation should be Vault-based
- macOS packaging is deferred until Mac hardware is available
- Package happens after 记忆与技能飞轮 + Foundation-Hardening + Full Product QA
- Skill Store / upload / share / paid marketplace — not now, deferred to v2.0
- User skill creation — not now

---

## Deferred from Earlier Phases (still open)

- AIWorkspaceWindow hook extraction
- aiConversationRepository extraction
- FileReadResult extraction from shared/types.ts
- Core entity types extraction from shared/types.ts
- main/chatHistory.ts cleanup
- sendAiMessage / ai:sendMessage migration
- Normalize IPC boundaries
- Unify SkillDetailLayout
- SkillFormRenderer.tsx > 600 lines

## Known Technical Debt (Accepted)

### Type-only Circular Dependencies
Status: Deferred intentionally. Not a blocker.

1. shared/types.ts <-> shared/ai/windowTypes.ts — type-only, no runtime risk
2. shared/types.ts <-> shared/backupTypes.ts — type-only, no runtime risk

### Rule
- Do not attempt to resolve these cycles in current phase
- New code must not add AI-window or backup domain types to shared/types.ts

---

## Forbidden
- No large redesigns without phase planning
- No navigation rewrites
- No unrelated architecture changes
- No block persistence (blocks are renderer-derived)
- No SkillStep model creation without dedicated phase planning
- **Do not build Store / upload / share / user Skill creation yet**
- **Do not treat database as source of truth for official skill definitions**
- **Audit before implementation** — read AI docs first; verify against official Skill registry