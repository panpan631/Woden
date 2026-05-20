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

## Skill Hub Roadmap

### ✅ Phase Skill-0 — 技能中心骨架（已完成）
- [x] 侧边栏"技能中心"一级入口
- [x] 内置产品思考框架（iframe 加载 pm_thinking.html）
- [x] 技能卡片列表
- [x] 本地 SQLite 存储技能元数据
- [x] 普通用户无需配置即可使用

### Phase Skill-1 — 技能引擎重构 + 多标签
- [ ] 定义技能配置格式（fields.json + prompts.json）
- [ ] Woden 原生渲染表单，不依赖 iframe
- [ ] 把 pm_thinking.html 转换为 skill.json 配置
  - 13个构建步骤 → 13个表单字段
  - 7个分析维度 → 7个表单字段
  - AI提示词 → Prompt模板
- [ ] 删除 iframe 加载方式，改为原生渲染
- [ ] 技能中心支持多标签同时使用
  - 每个技能可独立打开为一个标签
  - 切换标签不丢失当前数据
  - 类似浏览器标签页模式
- [ ] 标签页：新建 / 切换 / 关闭
- [ ] 每个技能项目数据独立保存

### Phase Skill-2 — 技能包格式（.wdskill）
- [ ] 定义 .wdskill 包格式：
  - manifest.json（技能元信息）
  - fields.json（表单字段定义）
  - prompts.json（AI提示词模板）
  - README.md（使用说明）
  - icon.svg（技能图标）
- [ ] 导入 .wdskill 文件（拖入或点击导入）
- [ ] 导出 .wdskill 文件（分享给他人）
- [ ] 技能版本管理（升级/回滚）
- [ ] 预留技能市场接口

### Phase Skill-3 — AI 生成技能
- [ ] 用自然语言描述需要的技能
  例："帮我做一个钢琴老师备课工具"
- [ ] AI 自动生成：
  - 表单字段列表
  - Prompt 模板
  - 技能配置文件
- [ ] 用户确认字段和 Prompt
- [ ] 保存为本地技能
- [ ] 可导出为 .wdskill 分享

### Phase Skill-4 — 安全层
- [ ] 导入技能包只能声明字段和 Prompt
- [ ] 禁止执行任意代码
- [ ] Schema 校验
- [ ] Prompt 模板变量校验
- [ ] 权限声明机制

### Phase Skill-5 — 多技能生态
- [ ] 内置更多岗位技能包：
  - 🎹 音乐教师备课工具
  - 📊 运营增长分析框架
  - ⚖️ 法务合同审查工具
  - 💼 销售话术训练框架
  - 👥 HR 面试评估框架
  - 🏗️ 研发代码审查工具
  - 🎯 创业商业计划框架
- [ ] 技能安装 / 卸载 / 启用 / 禁用
- [ ] 技能分类筛选
- [ ] 技能使用统计

---

## 发布节奏建议

v1.0  当前发布（Skill-0 iframe版本）
v1.1  Skill-1（引擎重构 + 多标签）
v1.2  Skill-2（导入导出 .wdskill）
v1.3  Skill-3（AI生成技能）
v2.0  Skill-5（多技能生态）

---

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
