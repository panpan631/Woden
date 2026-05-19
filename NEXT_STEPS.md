# Workspace Drawer — Feature Roadmap

> Last updated: 2026-05-20
> Current version: v9 Phase 2-D-2 completed

---

## Completed

- [x] Phase 2-D-0.5 — AI 与架构稳定化
- [x] Phase 2-D-1 — 会话历史持久化
- [x] Phase 2-D-2 — Token 与费用统计

## In Progress

- [ ] Phase 2-D-3 — 模型切换

---

## Upcoming

### Phase 2-D-3 — 模型切换
- DeepSeek Chat / Reasoner 切换
- 保存默认模型偏好
- 每个会话记录使用模型
- 为 Claude / OpenAI 预留接口入口
- ⚠️ **新增 provider 时必须同步更新 `shared/ai/modelPricing.ts`**，否则费用显示会回退到 DeepSeek 默认值导致不准确

### Phase 2-D-4 — 对话导出
- 导出 Markdown
- 导出 TXT
- 导出 JSON
- 后续可扩展 PDF

### Phase 2-D-6 — 图片与多模态支持
- AI 工作台支持 jpg / png / webp 附件
- 知识库支持图片导入
- OCR fallback（无 OCR 依赖时使用占位提示）
- DeepSeek 不支持图片时走文本 / OCR 提示路径

### Phase 3 — 本地打包
- Windows 安装包（electron-builder）
- macOS dmg
- 应用图标、版本号、应用名配置
- 本地可直接运行，无需 dev 模式

### Phase 6-A — 半自动本地任务执行器
- AI 分析用户请求，生成多步执行计划
- 用户逐步确认后执行
- 支持：打开软件 / 文件夹 / 网址 / 运行命令
- 执行日志显示

### Phase 6-B — 本地软件操作增强
- 操作 CAD / Office / 浏览器等本地软件
- 先实现安全白名单机制
- 后续考虑鼠标键盘自动化

---

## Deferred

- Phase 4 — Cloud Sync 云同步（跨设备同步工作空间与知识库）
- Phase 5 — Plugin / MCP 系统（第三方插件市场）

---

## Notes

- Phase 2-D-5 is reserved but not yet defined.
- Phase 6-B depends on Phase 6-A being stable first.
- Cloud Sync and Plugin System are intentionally deferred
  until core desktop experience is complete.
