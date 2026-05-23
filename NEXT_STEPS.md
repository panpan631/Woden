# Woden — Feature Roadmap

> Last updated: 2026-05-23
> Current phase: Official Skill Registry & Skill Center Stabilized → 记忆与技能飞轮

---

## ✅ 已完成

- [x] Phase 2-D-0.5 ~ 2-D-5 — AI 稳定化、会话历史、Token 统计、模型切换、对话导出、首次引导
- [x] Phase 3-A — Windows 打包
- [x] Phase 3-B — 更新通知
- [x] Phase 3-C — 崩溃日志
- [x] Phase Skill-0 ~ Skill-1.9 — 技能引擎、产品思考框架、多标签、分类筛选
- [x] Phase Workspace-AI — 工作空间级 AI 对话
- [x] Phase AI-Provider Enhancement — 6 providers, 27 models
- [x] Phase Skill-Hub-v1 — 5 个内置技能 + Skill Hub 完整界面
- [x] Phase Knowledge Vault × Skill Integration — 知识库与技能联动
- [x] Phase Workspace-Runtime — 6 类工具统一系统、autoStart、ToolBuilder
- [x] Phase Workspace-Dialog — 4 步向导弹窗编辑
- [x] Phase Sidebar-UI — AppSidebar + WorkspaceListView 分离
- [x] Phase Runtime-Fixes — 工具启动错误反馈、空状态处理
- [x] Phase AI-Chat-Enhanced ✅
  - File upload + parsing (PDF/DOCX/TXT/MD/CSV/images)
  - Slash commands (/clear, /save, /export, /analyze)
  - Conversation search
  - Message bookmark / pin
  - Block-based AI output (renderer-side markdown parsing)
  - AI → Vault → Skill Candidate flow
  - Workspace-aware AI context toggles (+ history cap)
- [x] Phase UI-Polish — 交互收尾
  - WorkspaceCard 交互重设计
  - AI Chat 布局稳定化
  - Knowledge Vault 重建 + add/edit 流程稳定化
  - WorkspaceFormDialog 层级/焦点修复
  - 手动 Knowledge Vault 引用
  - 批量删除
  - 重复启动 Toast 防护
  - useCopyFeedback 提取
- [x] **Phase Official Skill Registry & Skill Center Stabilization**
  - Official Skill registry (`shared/skills/builtins/index.ts`) as single source of truth
  - Skill Center UI: clean launcher surface, wide horizontal cards, whole-card click
  - Category badge / filter UI removed from visible launcher
  - Each official skill in its own file under `shared/skills/builtins/`
  - Skill Center / IPC handlers / execution all read from official registry
  - Database is NOT the source of truth for official skill definitions
  - Current official skill: `产品思考框架` (pmThinkingHub)
  - Vault rules documented: note content limit 500KB, file uploads not blocked by note limit
  - Security baseline: webSecurity enabled, deeper IPC/path/sandbox hardening deferred

---

## 🔄 当前阶段：记忆与技能飞轮

## 📋 下一阶段：记忆与技能飞轮

### 近期优先事项

1. **Dialog 替换向导** — 完善 workspace 创建/编辑流程
2. **AI 工作台引用选择器完善** — 改进 Vault 引用选择体验
3. **显示参考了哪条记录** — Vault 引用溯源显示
4. **Skill 执行结果自动入库** — AI 输出自动沉淀至 Knowledge Vault
5. **AI 输出一键沉淀优化** — 简化 AI output → Vault 流程
6. **知识库内容一键转 Skill** — Vault note → Skill step 快速转换

### Planned Memory Improvements（记忆改善）

- 显示 AI 参考了哪条记录
- 深度引用模式（完整文档替代摘要）
- 引用内容预算控制
- AI 输出沉淀优化
- Skill 结果自动入库
- Chunked retrieval
- Semantic vault search

### 当前 Knowledge Vault 限制（将在本阶段解决）

- 50k parser 截断上限
- 5k UI 预览截断上限
- 500-char AI 注入摘要
- 无语义检索
- 无 chunking
- 无 workspace-aware ranking

### Official Skill Registry Rules

| Rule | Detail |
|------|--------|
| Source of truth | `shared/skills/builtins/index.ts` |
| Adding a new official skill | Create file in `shared/skills/builtins/` + export/register in `index.ts` |
| Local first | Local official skills are the priority; remote updates come later |
| Store deferred | Skill Store / upload / share / paid marketplace is **not** being built now |
| Database role | May store user/custom state later, but is NOT the source of truth for official definitions |

---

## 📋 中期规划

### Phase Foundation-Hardening — 基础加固
- [ ] Error handling and graceful degradation
- [ ] Backup and restore UX 完善
- [ ] Database migration framework
- [ ] Workspace Context quality improvement

### Phase Skill-Validator — Agent Guardrails
- [ ] AI 输出完整性检查（字段/JSON/引用合法性）
- [ ] 危险命令检测
- [ ] Skill 权限声明校验
- [ ] Validator 集成到 Skill 执行链路

### Phase Skill-3 — AI 生成技能
- [ ] 自然语言描述 → AI 生成 Skill 定义
- [ ] 用户确认字段和 Prompt
- [ ] 保存为本地技能

---

## 📋 长期规划

### Phase Woden-Store — 技能市场
- [ ] .wdskill 提交 → 审核 → 上架
- [ ] 一键安装
- [ ] 免费/付费技能
- [ ] 技能评分与评价

### Phase MCP-Plugin — MCP 插件系统
- [ ] MCP 协议支持
- [ ] MCP 插件可放入 Store 销售

### Phase 6-A / 6-B — 半自动任务执行 + 本地软件操作
- [ ] AI 多步执行计划（用户逐步确认）
- [ ] 浏览器自动化
- [ ] 本地软件操作增强

---

## ⏸️ 延后

- Phase 4 — Cloud Sync 云同步
- Phase 5 — Plugin 系统（等 MCP 生态成熟）
- Skill Package (.wdskill) 完整导入导出 → v2.0

---

## 发布节奏

| 版本 | 内容 |
|------|------|
| v1.0 | Multi-Provider AI + Official Skill Registry + Knowledge Vault × Skill + Foundation-Hardening + 记忆与技能飞轮 |
| v1.1 | Skill-Validator + AI 生成技能 + Remote official skill updates |
| v2.0 | Woden Store + 多技能生态 + .wdskill 完整实现 + upload/share/paid marketplace |
| v3.0 | MCP 插件系统 + 自动化执行 |

---

## Notes

- Skill Store 上线前必须完成安全层
- .wdskill 导入导出推迟至 v2.0，当前仅维护格式文档
- Cloud Sync 和 Plugin System 延后到核心桌面体验完成
- SkillMeta 字段（author/storeId/signature 等）已预留，Store 上线时启用