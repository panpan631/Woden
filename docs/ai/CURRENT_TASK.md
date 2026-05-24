---
# Current Active Phase

Phase 记忆与技能飞轮 (Entering from Official Skill Registry & Skill Center Stabilization)

## Completed Phases
Recent completed phases:
- Phase Foundation-Hardening - COMPLETE
- Phase UI-Polish - COMPLETE
- Phase Official Skill Registry & Skill Center Stabilization - COMPLETE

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
Completed and now reference-only.
Canonical ownership for stable Skill Center, registry, Vault limits, and security baseline context lives in `docs/ai/Woden_Project_Context.md`.

---

## UI-Polish Status (Completed)
Completed historical phase.
Keep only as context for the current phase handoff; detailed polish history does not belong here.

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
Completed and tracked as runtime status, not current task detail.
See `docs/ai/runtime/Woden_Runtime_Status.md` for the canonical Runtime Kernel / Runtime Mapper status.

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
Longer-term memory improvements are owned by `docs/ai/Woden_Runtime_Roadmap_v2.md`.

---

## Completed AI-Chat-Enhanced Sprints (historical)
Historical reference only.
Detailed completed sprint history belongs in archive materials, not the current task truth source.

---

## Productization Order (after 记忆与技能飞轮)
Long-term sequencing is owned by `docs/ai/Woden_Runtime_Roadmap_v2.md`.

---

## Deferred Notes
- Knowledge graph remains deferred; first memory implementation stays Vault-based.
- Package happens after the current phase, Foundation-Hardening, and full product QA.
- Store / upload / share / user skill creation remain out of scope for now.

---

## Deferred from Earlier Phases (still open)
Older carry-over cleanup items remain deferred.
Only treat them as active if they block the current phase directly.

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
