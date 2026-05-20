# Woden — Feature Roadmap

> Last updated: 2026-05-21
> Current version: v9 Phase Skill-1.9

---

## ✅ 已完成

- [x] Phase 2-D-0.5 — AI 与架构稳定化
- [x] Phase 2-D-1 — 会话历史持久化
- [x] Phase 2-D-2 — Token 与费用统计
- [x] Phase 2-D-3 — 模型切换
- [x] Phase 2-D-4 — 对话导出
- [x] Phase 2-D-5 — 首次使用引导
- [x] Phase 3-A — Windows 打包
- [x] Phase 3-B — 更新通知
- [x] Phase 3-C — 崩溃日志
- [x] Phase Skill-0 — 技能中心骨架
- [x] Phase Skill-1 — 技能引擎重构 + 多标签
- [x] Phase Skill-1.5 — 产品思考框架完整重设计
- [x] Phase Skill-1.6 — AI Provider 配置 + 纵向交互
- [x] Phase Skill-1.7 — 全面体验修复
- [x] Phase Skill-1.8 — UI体验修复
- [x] Phase Skill-1.9 — 暗色模式 + 章节卡片 + AI对话框

---

## 🔄 进行中

### Phase Design-System — 设计系统
- [ ] 建立 renderer/styles/tokens.css（颜色/字体/间距/圆角/图标统一变量）
- [ ] 亮色/暗色完整变量定义
- [ ] 所有现有组件迁移到 CSS 变量
- [ ] 禁止硬编码颜色，统一使用 tokens
- [ ] 暗色模式全局覆盖 Tailwind 硬编码色

---

## 📋 近期规划

### Phase Skill-1.x-fix — 体验细节修复
- [ ] 重命名功能修复（window.prompt 被 Electron 屏蔽）
- [ ] 技能卡片内容截断修复
- [ ] 主题切换实际生效验证

### Phase Workspace-AI — 工作空间级 AI 对话
- [ ] 每个工作空间有专属 AI 对话入口
- [ ] 对话自动携带工作空间上下文（文件/链接/历史）
- [ ] 文件上传关联到工作空间
- [ ] 工作空间对话历史独立保存

### Phase AI-Chat-Enhanced — AI 对话增强
- [ ] 文件上传支持（PDF/TXT/MD/DOCX/CSV/图片）
- [ ] / 快捷指令：
  - /clear 清空对话
  - /export 导出对话
  - /save 保存到知识库
  - /analyze 分析选中内容
- [ ] 消息收藏/置顶
- [ ] 对话搜索

### Phase AI-Provider — 多模型支持
- [ ] OpenAI / GPT 系列接入
- [ ] Anthropic / Claude 系列接入
- [ ] Google Gemini 接入
- [ ] OpenRouter（聚合入口）
- [ ] Ollama（本地模型，预留接口）
- [ ] LM Studio（本地模型）
- [ ] Azure OpenAI
- [ ] 私有 OpenAI-compatible API
- [ ] Provider 切换时自动测试连接
- [ ] 模型定价自动更新

---

## 🗺️ 中期规划

### Phase Skill-2 — .wdskill 格式
- [ ] 定义 .wdskill 包格式：
  - manifest.json（技能元信息）
  - fields.json（表单字段定义）
  - prompts.json（AI提示词模板）
  - README.md（使用说明）
  - icon.svg（技能图标）
  - Permission Manifest（权限声明）
- [ ] 导入 .wdskill 文件（拖入或点击导入）
- [ ] 导出 .wdskill 文件（分享给他人）
- [ ] 技能版本管理（升级/回滚）
- [ ] 双击 .wdskill 文件自动导入（文件关联）

### Phase Skill-1.x — Knowledge Vault 联动
- [ ] Skill 表单可引用知识库内容
- [ ] AI 对话绑定到 Skill Project
- [ ] 字段变更历史记录
- [ ] Knowledge Vault 引用检查

### Phase Skill-3 — AI 生成技能
- [ ] 用自然语言描述需要的技能
  例："帮我做一个钢琴老师备课工具"
- [ ] AI 自动生成表单字段列表 + Prompt 模板
- [ ] 用户确认字段和 Prompt
- [ ] 保存为本地技能
- [ ] 可导出为 .wdskill 分享

### Phase Skill-Validator — Agent Guardrails
- [ ] 每次 AI 输出后经过 Validator 检查：
  - 字段是否完整
  - JSON 是否合法
  - 是否引用了不存在的 Knowledge Vault
  - 是否生成危险命令
  - 是否超出 Skill 权限声明
- [ ] Validator 集成到 Skill 执行链路
- [ ] 错误提示友好化

### Phase Skill-4 — 安全层
- [ ] 导入技能包只能声明字段和 Prompt
- [ ] 禁止执行任意代码
- [ ] Schema 校验
- [ ] Prompt 模板变量校验
- [ ] 权限声明机制（两级开发者体系）
  - 普通开发者：只能提交配置（表单+Prompt）
  - 认证开发者：可提交 MCP 插件（需人工审核）

---

## 🔮 长期规划

### Phase Skill-5 — 多技能生态
- [ ] 内置更多岗位技能包：
  - 🎹 音乐教师备课工具
  - 📊 运营增长分析框架
  - ⚖️ 法务合同审查工具
  - 💼 销售话术训练框架
  - 👥 HR 面试评估框架
  - 🏗️ 研发代码审查工具
  - 🎯 创业商业计划框架
  - 🗺️ 门店查询（高德API，需商业授权）
- [ ] 技能安装 / 卸载 / 启用 / 禁用
- [ ] 技能分类筛选
- [ ] 技能使用统计

### Phase Woden-Store — 技能市场
- [ ] 开发者提交 .wdskill → 人工审核 → 上架
- [ ] 用户一键安装技能
- [ ] 免费/付费技能（开发者分成）
- [ ] 技能评分与评价
- [ ] Store 后端服务（需独立部署）
- [ ] 两级开发者体系：
  - 普通开发者：配置类技能（自动审核）
  - 认证开发者：MCP 插件（人工审核，收费更高）

### Phase MCP-Plugin — MCP 插件系统
- [ ] 支持 MCP 协议（Model Context Protocol）
- [ ] MCP 插件可放入 Skill Store 销售
- [ ] 内置 MCP 插件示例：
  - 文件系统插件（读写本地文件）
  - 浏览器插件（自动操作网页）
  - Excel 插件（生成/修改表格）
  - 高德地图插件（门店查询、数据导出）

### Phase 6-A — 半自动任务执行器
- [ ] AI 多步执行计划
- [ ] 用户逐步确认
- [ ] 任务历史记录

### Phase 6-B — 本地软件操作增强
- [ ] 浏览器自动化（依赖 Phase 6-A）
- [ ] CAD / Office / 浏览器等操作
- [ ] 依赖 Phase 6-A 稳定后实施

---

## ⏸️ 延后

- Phase 4 — Cloud Sync 云同步（跨设备同步工作空间与知识库）
- Phase 5 — Plugin 系统（等 MCP 生态成熟后实施）

---

## 发布节奏建议

| 版本 | 内容 |
|------|------|
| v1.0 | 当前版本（Skill-1.9，Design-System完成后发布） |
| v1.1 | Skill-2 + AI-Provider 多模型 |
| v1.2 | Skill-1.x Knowledge Vault 联动 + Workspace-AI |
| v1.3 | Skill-3 AI 生成技能 + Skill-Validator |
| v1.4 | AI-Chat-Enhanced + MCP 预留 |
| v2.0 | Woden Store + 多技能生态 |
| v3.0 | MCP 插件系统 + 6-A/6-B 自动化 |

---

## Notes

- Skill Store 上线前必须完成 Skill-4 安全层
- AI-Provider 中 Ollama/LM Studio 预留接口，不做实际调用
- Phase 6-B 依赖 Phase 6-A 稳定
- Cloud Sync 和 Plugin System 延后到核心桌面体验完成
- 门店查询商业化需申请高德商业授权（需营业执照）
- Woden Store 商业化需注册个体工商户或公司
- 新增 Provider 定价需更新 shared/ai/modelPricing.ts
- SkillMeta 字段（author/storeId/signature等）已预留，Store 上线时启用
