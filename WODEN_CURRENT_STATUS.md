# WODEN_CURRENT_STATUS

生成时间：2026-05-28 Asia/Shanghai

## 1. 当前阶段
- Phase 2 — Runtime Safety Preconditions (Runtime Authority Entry)
- 当前主线以 Runtime authority roadmap 为准，旧的 Memory & Skill Flywheel 方向已归档。

## 2. 当前核心目标
- 维持 `main = sole execution authority`。
- 保持 `renderer = zero execution authority`。
- 将 Runtime 相关能力继续限制在 SafeTaskSpec -> RuntimePlan -> Preview/Confirm 的安全链路内。
- 继续推进 Skill Hub / New Skill / Runtime Preview 的前端与纯逻辑承接，不允许直接越过 Runtime 边界执行。

## 3. 当前已完成
- Runtime Kernel v0 稳定：SafeTaskSpec、Parser、Normalizer、Runtime Mapper、RuntimePlan、Runtime Boundaries 已落地。
- Runtime protocol 纯逻辑模块已具备：Requirement Review、Install Confirmation、Runtime Gate、Controlled Runtime Execution、Runtime Preview Payload 等。
- Skill Center 已完成一轮可用的 renderer-only UX 稳定化。
- New Skill draft/runtime mapping 相关流程已接入本地代码与测试。
- Skill package import UX 已有实现，并且最近本地提交已继续打磨导入体验。

## 4. 当前最高优先问题
- 按当前 `task_progress.md`，最高优先仍是 Skill Edit/Reopen v0 Step 2：
  - `NewSkillWorkspaceV0.tsx` reopening/edit flow
  - `SkillsPage.tsx` reopen/save wiring
  - 对应测试补齐
- 架构层面则仍以 Runtime Safety Preconditions 为最高优先约束，禁止越权执行路径扩散。

## 5. 当前开发顺序
1. 先守住 Runtime 边界与安全前提。
2. 再推进 New Skill / Skill Draft / Runtime Preview 的纯前端与纯逻辑承接。
3. 然后补足 Skill reopen/edit/save 流程与测试。
4. 后续才进入 Runtime Preview / Confirmation / Traceability 的下一阶段 UI 与协议衔接。

## 6. 当前禁止扩散方向
- renderer -> shell
- AI -> pip install
- hidden execution
- silent install
- unrestricted subprocess
- plugin marketplace
- workflow engine
- RAG / vector DB / embeddings
- 任何绕过 SafeTaskSpec / RuntimePlan 的执行路径

## 7. 当前 Runtime 原则
- `main/` 是唯一执行权威。
- `renderer/` 只做 UI 和本地状态，不直接触发系统执行。
- AI 输出不能直接执行，必须先进入协议层。
- Runtime 执行未来只能消费 RuntimePlan，不能消费 prompt text、raw JSON、UI state 或脚本草稿。
- 当前 v0 repair policy 仅允许 `abort`，不允许 retry / rollback / repair execution。

## 8. 当前 Skill Import 状态
- Skill package import 已有 renderer-side UI：`SkillPackageImporter.tsx`。
- 共享层已有 package validator：`shared/skillPackageValidator.ts`。
- 已有对应测试：`tests/SkillPackageImporter.test.tsx`。
- 最近本地 git 历史显示导入体验仍在持续打磨：`feat: improve skill package import ux`。
- 当前上下文下，Skill Import 属于 UI + validator + test 已到位的承接状态，不应扩成 runtime/import side effects。

## 9. 当前测试状态
- 当前本机实测：`npx vitest run` 通过。
- 结果：108 个测试文件，3368 个测试通过。
- 现存注意项：`tests/firstRun.test.ts` 仍有 Vitest mock hoist warning，但不阻塞通过。

## 10. 最近 git log --oneline -10
```text
25538979 feat: improve skill package import ux
79509334 test: stabilize skills page edit flow selectors
0b0b2c7f feat: reopen draft skill workspace
ed480e6d test: align skills page tests with one-page skill flow
72467a0f feat: refine runtime workspace interaction ux
9d5234e4 feat: stabilize new skill runtime mapping
94531ace feat: add runtime safety intake for new skill drafts
07bf828a feat: add new skill draft runtime v0
8317245d feat: finalize prompt workflow builder v0
f5dadbb8 fix: prevent duplicate ai assistant messages
```
