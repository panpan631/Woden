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
**v1.0 Readiness** — 在 v1.0 发布前完成以下核心能力：

### 1. Phase Design-System (进行中)
- renderer/styles/tokens.css 建立
- 亮色/暗色完整变量定义
- 所有组件迁移到 CSS 变量

### 2. ~~Phase AI-Provider Enhancement~~ ✅ 已完成
6 providers 支持、provider 配置持久化、AI 聊天可切换 provider、Workspace-AI 支持所有 providers、API key 安全加密、错误消息清晰。

### 3. Phase Skill-Hub-v1 — ✅ 已完成
增加多场景内置技能是采纳关键：
- 内置 5 个高质量 Skill（PM/Writing/Research/Coding/Marketing）
- Skill Hub 页面（类别过滤 + 搜索 + 技能卡片 + 详情面板）
- 动态表单渲染 + AI 执行 + 结果渲染
- 结果保存到 Workspace 对话历史
- 技能注册表模式（shared/skills/builtins/）
- 技能执行器（main/services/skillExecutor.ts）

### 4. Knowledge Vault × Skill Integration — 高优先级
知识库与技能联动是 WD 核心差异化：
- Skill 引用 Vault 内容
- AI 输出保存到 Vault
- Vault 内容构建 Skill 上下文

### 5. Phase Foundation-Hardening
- Error handling and graceful degradation
- Backup and restore UX
- Local skill usage analytics
- Database migration framework
- Onboarding review
- Workspace Context quality improvement

## Upcoming Phases (按优先级排序)

1. **Knowledge Vault × Skill Integration** — 知识库与技能联动（核心差异化）
2. **Phase Foundation-Hardening** — 基础加固
3. **Skill Package Specification Draft** — 技能包格式文档（仅文档，不实现导入导出）
4. **Phase Skill-Validator** — Agent Guardrails
5. **Phase Skill-3** — AI 生成技能
6. **Phase AI-Chat-Enhanced** — AI 对话增强
7. **Phase Woden-Store** — 技能市场
8. **Phase MCP-Plugin** — MCP 插件系统
9. **v1.0 Release Preparation**

## Strategic Priorities

### v1.0 Release-Critical
1. **Multi-Provider AI Support** — 用户必须能选择自己的 AI Provider
2. **Phase Skill-Hub-v1** — 多场景内置技能提升开箱即用体验
3. **Knowledge Vault × Skill Integration** — AI 资产沉淀闭环
4. **Foundation-Hardening** — 稳定性和错误处理

### v1.0 后（生态建设）
- Skill Package (.wdskill) 导入导出 — 推迟至 v2.0，当前仅维护格式文档
- Woden Store — 依赖技能生态成熟
- MCP Plugin System — 依赖 Woden Store 生态
- 技能安全层 — Store 上线前必须完成

### 技术债务
- Backup/Restore UX 完善
- Database migration framework
- Error boundary 覆盖
- 统一主题变量迁移