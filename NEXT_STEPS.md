# Workspace Drawer — Feature Roadmap

> Last updated: 2026-05-20
> Current version: v9 Phase 2-D-4 completed

---

## Completed

- [x] Phase 2-D-0.5 — AI 与架构稳定化
- [x] Phase 2-D-1 — 会话历史持久化
- [x] Phase 2-D-2 — Token 与费用统计
- [x] Phase 2-D-3 — 模型切换
- [x] Phase 2-D-4 — 对话导出

## In Progress

- [ ] Phase 2-D-5 — 首次使用引导

---

## Upcoming

### Phase 2-D-5 — 首次使用引导
- 检测是否首次启动
- API Key 设置引导（图文步骤）
- 说明新用户有免费额度
- 说明 Key 只存本地

### Phase 3-A — Windows 打包
- electron-builder 配置
- Windows .exe 安装包
- 应用图标、版本号、应用名
- 本地可直接运行，无需 dev 模式

### Phase 2-D-6 — 完整备份与恢复
- 导出全部数据（工作空间 + 知识库 + 对话记录）
- 导入恢复全部数据
- 换电脑 / 重装系统后完整恢复

### Phase 3-B — 自动更新
- 软件内检测新版本
- 一键更新
- 更新日志显示

### Phase 3-C — 崩溃日志
- 本地错误日志文件
- 崩溃时自动记录
- 用户可查看并复制发给开发者

### Phase 2-D-7 — 图片与多模态支持
- AI 工作台支持 jpg / png / webp 附件
- 知识库支持图片导入
- OCR fallback
- DeepSeek 不支持图片时走文本提示路径

---

## Deferred

- Phase 4 — Cloud Sync 云同步（跨设备同步工作空间与知识库）
- Phase 5 — Plugin / MCP 系统（第三方插件市场）
- Phase 6-A — 半自动本地任务执行器（AI 多步执行计划，用户逐步确认）
- Phase 6-B — 本地软件操作增强（CAD / Office / 浏览器等，依赖 Phase 6-A）

---

## Notes

- Phase 2-D-5 is reserved but not yet defined.
- Phase 6-B depends on Phase 6-A being stable first.
- Cloud Sync and Plugin System are intentionally deferred
  until core desktop experience is complete.
- New provider pricing must be added to shared/ai/modelPricing.ts when added.
