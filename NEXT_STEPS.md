# Woden — Feature Roadmap

> Last updated: 2026-05-20
> Current version: v9 Phase Skill-0 completed

---

## Completed

- [x] Phase 2-D-0.5 — AI 与架构稳定化
- [x] Phase 2-D-1 — 会话历史持久化
- [x] Phase 2-D-2 — Token 与费用统计
- [x] Phase 2-D-3 — 模型切换
- [x] Phase 2-D-4 — 对话导出
- [x] Phase 2-D-5 — 首次使用引导
- [x] Phase 3-A — Windows 打包 (electron-builder/.exe/图标/versionName/build:win 脚本)
- [x] Phase 3-B — 更新通知 (GitHub 版本检测 + 非侵入式横幅 + 浏览器打开下载页)
- [x] Phase 3-C — 崩溃日志
- [x] Phase Skill-0 — 技能中心骨架

---

## Upcoming

### v1.0 Release Preparation
- 功能完整度审核
- 文档完善
- 发布流程

### Phase Skill-1 — PM 思考框架完整实现
- [ ] 创造模式（产品构建）
- [ ] 分析模式（产品分析）
- [ ] 框架表单填写
- [ ] Prompt 自动生成
- [ ] 发送到 AI 工作台
- [ ] 保存历史记录
- [ ] 导出分析结果（Markdown/PDF）

### Phase Skill-2 — 技能包格式
- [ ] 定义 .wdskill 包格式
- [ ] manifest.json + schema.json + prompts.json
- [ ] 导入 .wdskill 文件
- [ ] 导出 .wdskill 文件

### Phase Skill-3 — AI 生成技能
- [ ] 用自然语言描述需要的技能
- [ ] AI 生成 .wdskill 草稿
- [ ] 用户确认字段和 Prompt
- [ ] 保存为本地技能，可导出

### Phase Skill-4 — 安全层
- [ ] 禁止任意代码执行
- [ ] Skill schema 校验
- [ ] Prompt 模板变量校验

### Phase 2-D-7 — 图片与多模态支持
- [ ] AI 工作台支持 jpg / png / webp 附件
- [ ] 知识库支持图片导入
- [ ] OCR fallback
- [ ] DeepSeek 不支持图片时走文本提示路径

---

## Deferred

- Phase 4 — Cloud Sync 云同步（跨设备同步工作空间与知识库）
- Phase 5 — Plugin / MCP 系统（第三方插件市场）
- Phase 6-A — 半自动本地任务执行器（AI 多步执行计划，用户逐步确认）
- Phase 6-B — 本地软件操作增强（CAD / Office / 浏览器等，依赖 Phase 6-A）

---

## Notes

- Phase 2-D-5 已完成：检测首次启动 → 弹出 4 步引导（欢迎、API Key 设置、隐私说明、免费额度）→ 标记完成
- Phase 3-B 已完成：GitHub API 版本检测，非侵入式顶部横幅，浏览器打开下载页，无自动下载/安装
- Phase 3-C 已完成：本地错误日志文件，崩溃时自动记录，用户可查看并复制发给开发者
- Phase Skill-0 已完成：技能中心骨架，内置产品思考框架（pm_thinking.html via iframe），skillRepository，IPC 注册，Preload 暴露
- Phase 6-B depends on Phase 6-A being stable first.
- Cloud Sync and Plugin System are intentionally deferred until core desktop experience is complete.
- New provider pricing must be added to shared/ai/modelPricing.ts when added.
- Skill Hub phases take priority over deferred Cloud Sync/Plugin System items.
