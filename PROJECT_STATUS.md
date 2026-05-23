# Woden — Project Status

## Current Version
v9 Skill-Hub-v1 (6 providers, 27 models, 5 built-in skills)

## Validation
- TypeScript: clean (tsconfig.node.json + tsconfig.json both pass)
- Tests: 602/602 passing
- Tag: v9-skill-hub-v1 (current), v9-ai-provider-enhancement (previous)

## Completed Phases
- Phase 2-D-0.5 ~ 2-D-5: AI稳定化、会话历史、Token统计、模型切换、对话导出、首次引导
- Phase 3-A: Windows打包
- Phase 3-B: 更新通知
- Phase 3-C: 崩溃日志
- Phase Skill-0: 技能中心骨架
- Phase Skill-1: 技能引擎重构 + 多标签
- Phase Skill-1.5: 产品思考框架完整重设计
- Phase Skill-1.6: 分类筛选栏可编辑、产品思考框架纵向交互、AI Provider 配置页、对话收藏置顶
- Phase Skill-1.7: AI 对话复制/重试/Markdown、设置页常用设置、备份规则升级、产品技能背景步骤/章节 AI/完整 Prompt 导出
- Phase Skill-1.8: UI体验修复 — 统一主题颜色、主题切换实际生效、布局优化底部按钮固定、章节独立卡片显示、章节AI对话框修复、输入框失焦修复、对话单条导出代替选择性导出
- Phase Skill-1.9: 暗色模式颜色对齐 Claude 风格、章节独立卡片 UI 强化、AI 对话框统一为 ChapterChat 组件
- Phase Cleanup: 设置页清理 — 删除主题切换（仅保留亮色）、删除 AI 模型配置区块、删除崩溃日志显示、备份区块仅保留导入按钮；AI 对话列表 hover 按钮颜色修复
- Phase Workspace-AI: 工作空间级 AI 对话 — 每个工作空间独立 AI 窗口、对话历史隔离、Workspace Context 自动注入
- Phase Pre-Skill-2 Stabilization: 备份遗漏修复、API Key 安全加密存储、文档状态更新、main/ipc.ts 第一轮拆分
- Phase AI-Provider Enhancement: 6 providers (DeepSeek/OpenAI/Anthropic/Gemini/OpenRouter/Ollama), 27 models, Anthropic Messages API adapter, Gemini generateContent API adapter, OpenAI-compatible adapter for OpenAI/OpenRouter/Ollama, deepseekAdapter (retained), Provider settings UI (CRUD/enable/disable/set default/test), API key encryption, user-facing errors

## Current Focus
**UI-Polish 收尾** — 完成 UI 打磨后进入记忆与技能飞轮阶段

### 已完成的本阶段工作
- WorkspaceCard 交互重设计
- AI Chat 布局稳定化
- Knowledge Vault 重建
- Knowledge Vault note/link 添加流程稳定化
- WorkspaceFormDialog 层级/焦点修复
- AI Workspace 手动知识库引用
- 批量删除支持
- 重复启动 Toast 防护
- useCopyFeedback 提取

### 下一阶段：记忆与技能飞轮

## Engineering Health Check (2026-05-23)

- **Circular dependency check (Madge)**: passed — no circular dependencies detected.
- **Dead-code scan (Knip)**: completed. Unused files, exports, and dependencies were reported, but many are likely dynamic-import, runtime, or future-phase false positives. No cleanup is performed in this phase.
- **Cleanup is deferred** — do not delete platform scanners (`main/platform/windows/appScanner.ts`, `main/platform/macos/appScanner.ts`, `main/platform/linux/appScanner.ts`) or skill/vault future hooks.
- **`createVaultNoteFromSkillResult`** is relevant to the upcoming "记忆与技能飞轮" phase; do not remove.

## Current Knowledge Vault Status

### Stable
- Note 创建/编辑
- Link 创建
- 批量删除
- 不支持文件类型过滤
- 手动 AI 引用

### Current Limitations
- 50k parser 截断上限
- 5k UI 预览截断上限
- 500-char AI 注入摘要
- 无语义检索
- 无 chunking
- 无 workspace-aware ranking

### Knowledge Vault Text Pipeline

1. **UI 预览截断** — Vault 预览 UI 仅显示前 5,000 字符（仅表现层，完整文本不受影响）
2. **Parser 存储限制** — 文件解析器在 DB 保存前截断提取文本至 50,000 字符（当前阶段稳定性/性能考虑）
3. **AI 上下文注入行为** — 手动 vault 引用每项注入约 500 字符摘要；AI 当前使用摘要式上下文注入
4. **当前架构定位** — 使用「手动引用 + 摘要注入」，非「完整语义记忆系统」

### 将来方向（记忆与技能飞轮阶段）
- Vault Context Budget
- 深度引用模式
- 更智能的摘要选择
- chunked retrieval
- semantic vault search

## Upcoming Phases (按优先级排序)

1. **记忆与技能飞轮** — 深度引用、语义检索、输出沉淀、Skill 结果自动入库
2. **Phase Foundation-Hardening** — 基础加固
3. **Phase Skill-Validator** — Agent Guardrails
4. **Phase Skill-3** — AI 生成技能
5. **Phase Woden-Store** — 技能市场
6. **Phase MCP-Plugin** — MCP 插件系统
7. **v1.0 Release Preparation**

## Strategic Priorities

### v1.0 Release-Critical
1. **Multi-Provider AI Support** ✅ — 6 providers, 27 models
2. **Phase Skill-Hub-v1** ✅ — 5 个内置技能
3. **Knowledge Vault × Skill Integration** ✅ — 知识库与技能联动
4. **UI-Polish 收尾** — 交互打磨
5. **记忆与技能飞轮** — AI 资产沉淀深化

### v1.0 后（生态建设）
- Skill Package (.wdskill) 导入导出 — 推迟至 v2.0
- Woden Store — 依赖技能生态成熟
- MCP Plugin System — 依赖 Woden Store 生态
- 技能安全层 — Store 上线前必须完成