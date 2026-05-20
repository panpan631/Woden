# Woden — Next Steps

## Phase Status

| Phase | Status | Version |
|-------|--------|---------|
| Phase 1 — Foundation | Done | v5 |
| Phase 2-A — AI Workspace OS | Done | v8 |
| Phase 2-B — Knowledge Vault Usability | Done | v9 |
| Phase 2-C-0 — AI Provider Abstraction | Done | v9 |
| Phase 2-D-1 — Conversation Persistence | Done | v9 |
| Phase 2-D-2 — Token and Cost Tracking | Done | v9 |
| Phase 2-D-3 — Model Switching | Done | v9 |
| Phase 2-D-4 — Conversation Export | Done | v9 |
| Phase 2-D-5 — First Run Onboarding | Done | v9 |
| Phase UI-1 — Visual Redesign | Done | v9 |
| Phase 3-A — Windows Packaging | Done | v9 |
| Phase 3-B — Update Notification | Done | v9 |
| Phase 3-C — Crash Logs | Done | v9 |
| Phase Skill-0 — Skill Hub Skeleton | Done | v9 |
| Phase Skill-1 — 技能引擎重构 + 多标签 | Done | v9 |
| Phase Skill-1.5 — 产品思考框架完整重设计 | Done | v9 |
| Phase Skill-1.6 — 分类编辑 + 纵向交互 + 对话修复 | Done | v9 |
| Phase Skill-1.7 — 全面体验修复 Fix2-10 | Done | v9 |
| Phase Skill-1.8 — UI体验修复 — 主题/布局/章节/对话导出 | Done | v9 |
| Phase Skill-1.9 — 暗色模式+章节卡片+AI对话框修复 | Done | v9 |
| AI-Provider 配置页 | In Progress | v9 |
| Phase Skill-2 — .wdskill 导入导出 | Upcoming | v10 |
| Phase Skill-3 — AI 生成技能 | Upcoming | v10 |
| Phase Skill-4 — 安全沙箱 | Upcoming | v10 |
| Phase Skill-5 — Skill Hub Store | Upcoming | v10 |
| Phase 4 — Mac/Linux packaging | Stretch | v10+ |

## Current Focus

Phase Skill-1.8 已完成 UI体验修复：统一主题颜色（去掉橘黄色）、主题切换实际生效（亮色/暗色/跟随系统）、布局优化底部按钮固定、章节独立卡片显示、章节 AI 对话框修复（尺寸/发送逻辑/多轮/复制）、输入框失焦修复、对话单条导出（Markdown/TXT/JSON）。

## Next Up

1. 继续完成 AI Provider 的真实跨厂商协议适配。
2. Phase Skill-2：实现 `.wdskill` 导入导出、签名验证和内置技能回环测试。
3. Phase Skill-3：AI 生成技能，但继续禁止任意代码执行。

## Out of Scope For Current Phase

- Ollama 本地模型实际调用。
- Azure 特殊认证。
- `.wdskill` 导入。
- AI 生成技能。
- 云同步。
- 任意代码执行。
