# Woden Long-Term Runtime Roadmap v2

## 1. Runtime Kernel
目标：
先把"单任务安全执行"做稳定。

核心能力：
- Script Runtime
- Risk Classification
- Error Classification
- Repair Eligibility
- Repair Request
- Repair Prompt
- SafeTaskSpec
- SafeTaskSpec Parser
- SafeTaskSpec Normalizer
- Runtime Mapper
- RuntimePlan
- RuntimePlan Consumption Boundary
- Execution Summary
- Safety Skeleton

技术实现：
用户/AI 输出不能直接执行，必须先进入协议层：
AI output → SafeTaskSpec → Normalizer → Runtime Mapper → RuntimePlan → Consumption Boundary → Preview → Approval → Execution。

核心原则：
Runtime 不相信 AI。
AI 可以犯错，但 Runtime 不能失控。

---

## 2. Skill Creation Protocol
目标：
解决用户点击 Skill Center 的 AI 按钮后，Woden 如何理解自然语言。

不是：
用户 → 裸 GPT → 直接生成 Skill。

而是：
用户 → Woden 状态机 → GPT → SkillIntent JSON → Parser → 状态流转。

当前技术路径：
- SkillCreationPrompt
- SkillIntent Parser
- SkillCreationState
- SkillCreationConversation
- SkillCreationSimulation
- Manual CLI Simulation

状态：
- idle
- intent_capture
- clarification_required
- draft_ready
- rejected

核心作用：
把用户自然语言先压缩成 SkillIntent，而不是直接生成代码。

---

## 3. SkillDraft v0
目标：
把"用户想做的 Skill"变成可审查的草稿。

SkillDraft 不是正式 Skill，也不是脚本。

它应该描述：
- Skill 名称
- Skill 目标
- 输入类型
- 输出类型
- capabilityType
- 风险等级
- 允许动作
- 禁止动作
- 是否需要依赖
- 是否需要联网
- 是否只读
- 是否允许覆盖
- 用户还需要确认什么

例子：
用户说："我想做一个 DXF 查看器。"

SkillDraft：
- 名称：DXF Viewer
- 类型：viewer
- 输入：.dxf 文件
- 输出：预览图 / 图层信息
- 风险：read_only
- 禁止：修改原文件、覆盖、删除
- 状态：等待用户确认

核心作用：
让用户先看到"Woden 理解成了什么"，再决定是否继续。

---

## 4. SkillDraft → Runtime
目标：
把 SkillDraft 翻译成 Runtime 能执行的协议。

SkillDraft 是产品层语言。
Runtime 只认 SafeTaskSpec / RuntimePlan。

技术路径：
SkillDraft → SafeTaskSpec → Normalizer → Runtime Mapper → RuntimePlan → Consumption Boundary。

例子：
SkillDraft：
"DXF Viewer，只读读取 DXF，生成预览。"

翻译成：
- riskType: read_only
- inputScope: selected .dxf file
- outputPolicy: new_output
- allowedActions: read file, generate preview
- forbiddenActions: modify original, overwrite, delete
- requiresPreview: true
- requiresConfirmation: true

核心作用：
不让 AI 从 Skill 草稿直接跳到脚本或执行。

---

## 5. Skill Center AI Entry / UI
目标：
真正接入用户看到的 AI 按钮。

用户流程：
用户点击 Skill Center AI
→ 输入想创建的 Skill
→ Woden 构造 SkillCreationPrompt
→ AI 返回 SkillIntent JSON
→ Parser 校验
→ State Machine 流转
→ clarification / SkillDraft preview
→ 用户确认

技术路径：
先接 UI，但不接执行。
先展示：
- 当前状态
- 缺失信息
- SkillDraft 预览
- 风险提示
- 用户确认按钮

【补充】用户界面语言定义：
技术层使用 SafeTaskSpec / RuntimePlan 等术语。
用户界面必须使用普通语言：
- SafeTaskSpec → 「Woden 的理解」
- riskType: read_only → 「只读取，不修改文件」
- forbiddenActions → 「不会做的事」
- requiresConfirmation → 「执行前需要你确认」
原则：用户看不到任何技术术语。

核心原则：
UI 只是入口，不能绕过协议层。

---

## 6. Controlled Script Generation
目标：
允许 AI 生成脚本，但必须受控。

不是：
用户需求 → AI 直接写脚本。

而是：
SkillDraft / SafeTaskSpec / RuntimePlan → Script Generation Prompt → Script Preview → Static Validation → Dry-run → User Approval。

技术实现：
- 只允许在 RuntimePlan 范围内生成脚本
- 不允许生成超出 allowedActions 的行为
- 不允许违反 forbiddenActions
- 生成脚本后必须走现有 ScriptPreview / Validation / Risk / Approval 流程

【补充】用户主动权限降级：
用户可以在确认环节主动收紧权限：
- 「我只想只读，不要任何写操作」
- 「不要联网」
- 「只处理这一个文件，不要批量」
用户收紧后，Runtime 重新校验 SafeTaskSpec。
不允许用户升级权限，只允许降级。

核心作用：
AI 可以写代码，但不能决定权限。

---

## 7. Controlled Repair Loop
目标：
脚本失败后，AI 可以有限修复。

流程：
Execution Error
→ Error Classification
→ Repair Eligibility
→ Repair Request
→ Repair Prompt
→ AI Repair Output
→ Dry-run
→ Risk Compare
→ User Approval
→ Re-execution

技术原则：
AI 只能在 RepairScope 内修。
不能因为修 bug 引入新权限。
不能从 read_only 修成 overwrite/delete。
最多限定重试次数。

【补充】失败的优雅退出：
修复失败超过最大次数后：
- 停止所有执行
- 保留已完成步骤的结果（不回滚已成功部分）
- 显示清晰的失败原因（用户能看懂的语言）
- 提供三个出口：
  1. 「修改需求重新开始」
  2. 「保留已完成部分，手动处理剩余」
  3. 「全部放弃，回滚到初始状态」
- 生成失败报告，存入执行历史

核心作用：
让 AI 修错，但不能借修错扩大权限。
失败不等于崩溃，用户永远有退路。

---

## 8. Audit / Replay / Rollback
目标：
让 Woden 从"能执行"变成"可信执行"。

核心能力：
- Execution Manifest
- RuntimePlan snapshot
- SafeTaskSpec snapshot
- Script snapshot
- Input/output summary
- Decision reasons
- Approval record
- Replay
- Rollback
- Diff
- Audit export

技术实现：
每次执行都记录：
谁发起、AI 生成了什么、Woden 接受了什么、用户确认了什么、实际执行了什么、输出在哪里。

【补充】用户数据归属与迁移：
所有执行历史、SafeTaskSpec、RuntimePlan、Audit 记录
完全属于用户，存储在本地。

支持：
- 导出全部执行历史为标准格式（JSON/Markdown）
- 换电脑时完整迁移
- 用户可随时删除任意记录
- Woden 服务器不存储任何执行数据

原则：
这些数据是用户的工作资产，不是 Woden 的数据。

核心作用：
以后用户能知道：
Woden 到底做了什么，为什么做，能不能复现，能不能回滚。

---

## 9. Runtime Orchestration
目标：
开始支持更复杂的单任务编排，但还不是完整 Task Graph。

开始出现：
- dependency
- approval gate chain
- rollback chain
- runtime orchestration
- multi-step runtime plan

例子：
Step 1: 扫描文件
Step 2: 生成预览
Step 3: 用户确认
Step 4: 执行重命名
Step 5: 生成 summary

技术原则：
每一步都必须有：
- 输入
- 输出
- 风险
- approval gate
- rollback possibility
- audit record

核心作用：
让 Woden 从"单动作执行"进入"受控多阶段执行"。

---

## 10. Task Graph Runtime
目标：
真正支持多步骤工作流。

例子：
OCR
→ 提取表格
→ 生成 Excel
→ 重命名文件
→ 归档
→ 生成报告

技术实现：
- TaskNode
- edges / dependencies
- node-level risk
- node-level approval
- node-level rollback
- graph-level audit
- graph replay

为什么后期做：
因为 Task Graph 是 Runtime Orchestrator。
如果前面的 SafeTaskSpec / RuntimePlan / Approval / Audit 不稳，多步骤编排会提前失控。

核心原则：
不能为了酷炫工作流，牺牲 Runtime 安全边界。

---

## 11. Third-Party Skill Runtime Validation
目标：
Skill Store 上线前，必须定义第三方 Skill 的审查流程。

【新增章节】

问题：
第三方开发者上传的 Skill 进入 Runtime 时，如何保证安全？

流程：
开发者上传 Skill
→ Skill 必须包含标准 SafeTaskSpec 声明
→ Woden 自动校验：
  - 声明的权限是否超出白名单
  - forbiddenActions 是否完整
  - 是否声明了所有依赖
  - 是否声明了联网需求
→ 校验通过 → 进入 Store 审核队列
→ 用户安装后，Runtime 仍然独立校验
→ 实际执行权限以 Runtime 校验为准
  不以开发者声明为准

核心原则：
开发者声明是参考，Runtime 校验是最终裁决。
即使开发者声明「只读」，Runtime 仍然独立验证。

---

## 12. Privacy-First Mode
目标：
为隐私敏感用户（医生/律师/财务/HR）提供完全本地化路径。

【新增章节】

不能等到第11阶段（Small Runtime Models）才考虑。
隐私用户从第一天就有这个需求。

隐私优先模式包含：
- AI 推理使用本地 Ollama 模型
- 不调用任何外部 API
- 所有数据在本地处理
- Runtime 日志不离开本地
- 执行历史不同步任何云端

适用场景：
- 医疗文件处理（病人数据不能出院）
- 法律文件审查（客户资料不能泄露）
- 财务数据分析（公司数据不能上云）
- HR 数据处理（员工信息高度敏感）

技术路径：
- 用户在设置里开启「隐私优先模式」
- Woden 自动切换 AI 调用到本地 Ollama
- 如果本地模型未安装，引导用户安装
- 隐私模式下禁用所有外部 API 调用

核心原则：
隐私优先模式是用户的选择权，不是高级功能。
任何用户都可以开启，不需要付费。

---

## 13. Small Runtime Models
目标：
用本地小模型替代部分大模型能力。

适合蒸馏的任务：
- 用户需求 → SkillIntent
- SkillIntent → SkillDraft
- SkillDraft → SafeTaskSpec
- 风险分类辅助
- 缺失信息识别

不适合早期蒸馏的任务：
- 复杂脚本生成
- 高风险执行判断
- 多步骤编排决策
- 安全边界最终裁决

技术路径：
先用大模型跑通协议数据。
积累真实样本。
再蒸馏本地小模型。
小模型只做"翻译辅助"，Runtime 仍然做最终校验。

核心原则：
小模型可以替代语言理解的一部分。
不能替代 Runtime 安全边界。

---

# 总结

当前阶段：
先做单任务 Runtime Kernel 和 Skill Creation Protocol。

近期目标：
自然语言 → SkillIntent → SkillDraft → SafeTaskSpec → RuntimePlan。

中期目标：
受控脚本生成、受控修复、审计回放、第三方 Skill 审查。

后期目标：
Runtime Orchestration、Task Graph、隐私优先模式、Small Runtime Models。

Woden 的目标不是让 AI 更自由。
Woden 的目标是：
即使 AI 犯错，Runtime 也不会失控。
即使第三方 Skill 有问题，用户数据不会受损。
即使用户不懂技术，也能看懂 Woden 在做什么。
