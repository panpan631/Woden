# Woden — Feature Roadmap

> Last updated: 2026-05-22
> Current version: v9 Workspace Runtime Stabilization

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
- [x] Phase Workspace-AI — 工作空间级 AI 对话
- [x] Phase AI-Provider Enhancement — 多Provider支持（6 providers, 27 models）
- [x] Phase Skill-Hub-v1 — 5 个内置技能 + Skill Hub 完整界面
- [x] Phase Knowledge Vault × Skill Integration — 知识库与技能联动
- [x] Phase Workspace-Runtime — 工作空间运行时稳定化
  - 6 类工具统一系统：URL / 文件 / 文件夹 / 程序 / 命令 / 脚本
  - ToolBuilder 统一编辑界面
  - autoStart 持久化与启动执行
  - 卡片工具手动执行 + 展开/收起
- [x] Phase Workspace-Dialog — 弹窗式工作空间编辑
  - 4 步向导流程（基本信息 → 项目路径 → 资源与工具 → AI 上下文）
  - 项目路径与 AI 上下文均为可选步
- [x] Phase Sidebar-UI — 侧边栏与界面重构
  - AppSidebar + WorkspaceListView 分离
  - 编辑视图整合到卡片式布局
- [x] Phase Runtime-Fixes — 运行时交互修复
  - 工具启动错误反馈
  - 无 autoStart 工具时的友好提示
  - 空状态与加载状态处理

---

## 🔄 进行中

### Phase Design-System — 设计系统
- [ ] 建立 renderer/styles/tokens.css（颜色/字体/间距/圆角/图标统一变量）
- [ ] 亮色/暗色完整变量定义
- [ ] 所有现有组件迁移到 CSS 变量
- [ ] 禁止硬编码颜色，统一使用 tokens
- [ ] 暗色模式全局覆盖 Tailwind 硬编码色

---

## 📋 v1.0 前优先事项

### 1. ~~Phase AI-Provider Enhancement — 多模型支持~~ ✅ 已完成
- [x] OpenAI / GPT 系列接入
- [x] Anthropic / Claude 系列接入
- [x] Google Gemini 接入
- [x] OpenRouter（聚合入口）
- [x] Ollama（本地模型）
- ~~LM Studio / Azure OpenAI / 私有 OpenAI-compatible~~ → 通过 custom baseUrl + OpenAI-compatible adapter 覆盖
- ~~Provider fallback~~ → 延后至 v1.1
- ~~Provider health checks~~ → 延后至 v1.1

### 2. Phase Skill-Hub-v1 — 更多内置技能（采纳关键） ✅ 已完成
- [x] 内置 5 个以上高质量 Skill
- [x] PM 场景技能：PRD 生成器
- [x] Writing 场景技能：长文写作助手
- [x] Research 场景技能：研究综合器
- [x] Coding 场景技能：代码审查助手
- [x] Marketing 场景技能：营销活动策划器
- [x] 技能分类筛选优化（类别过滤 + 搜索 + Hub 统一界面）
- [x] Skill Hub 页面（技能卡片 → 详情面板 → 动态表单 → AI 执行 → 结果渲染）
- [x] 结果保存到 Workspace 对话历史
- [x] 技能注册表模式（shared/skills/builtins/）
- [x] 技能执行器（main/services/skillExecutor.ts）

### 3. Phase Knowledge Vault × Skill Integration — 知识库与技能联动 ✅ 已完成
- [x] Skill 表单可引用知识库内容
- [x] AI 输出可保存到知识库
- [x] 知识库内容可用于构建 Skill 上下文
- [x] AI 对话绑定到 Skill Project
- [x] 字段变更历史记录
- [x] Knowledge Vault 引用检查

### 4. Phase Runtime-Polish — 运行时体验提升
- [ ] 工具排序 / 启动顺序控制
- [ ] 更完善的运行时反馈（进度、状态、错误详情）
- [ ] AI 上下文质量改进

### 5. Phase Foundation-Hardening — 基础加固
- [ ] Error handling and graceful degradation
- [ ] Backup and restore UX（用户界面完善）
- [ ] Local skill usage analytics
- [ ] Database migration framework
- [ ] Onboarding review
- [ ] Workspace Context quality improvement

### 6. 🔮 Phase Project-Awareness — 项目感知层（规划中）

⚠️ 以下功能**尚未实现**，属于未来规划。

- [ ] 项目目录扫描：自动发现项目中的关键文件（package.json、Makefile 等），生成项目摘要
- [ ] 语义项目上下文：从项目文件中提取技术栈、依赖、构建命令等信息，注入 AI 上下文
- [ ] 智能工具推荐：根据项目类型（Node / Python / Go / Rust）推荐对应的命令/脚本工具

> 当前 Woden 的工作空间**不会**自动扫描项目目录或推断技术栈。`项目路径` 字段仅作为可选元数据存在，用于：
> - 启动时在资源管理器打开文件夹
> - 工具（脚本/命令）的执行根目录
> - AI 对话中注入路径信息

---

## 📋 中期规划

### 5. Skill Package Specification Draft — 技能包格式文档
- [ ] .wdskill package format draft（仅文档）
- [ ] manifest schema（技能元信息定义）
- [ ] permission schema（权限声明定义）
- [ ] validation rules（格式校验规则）
- [ ] 暂不实现：
  - 完整导入 UI
  - 完整导出 UI
  - Store 集成
  - 社区分享

### 6. Phase Skill-Validator — Agent Guardrails
- [ ] 每次 AI 输出后经过 Validator 检查：
  - 字段是否完整
  - JSON 是否合法
  - 是否引用了不存在的 Knowledge Vault
  - 是否生成危险命令
  - 是否超出 Skill 权限声明
- [ ] Validator 集成到 Skill 执行链路
- [ ] 错误提示友好化

### Phase Skill-1.x-fix — 体验细节修复
- [ ] 重命名功能修复（window.prompt 被 Electron 屏蔽）
- [ ] 技能卡片内容截断修复
- [ ] 主题切换实际生效验证

### Phase AI-Chat-Enhanced — AI 对话增强
- [ ] **Block-based AI output**
  - Segment AI responses into independent, actionable blocks
  - Copy individual blocks independently
  - Save block to Knowledge Vault
  - Save block to Skill step
  - Export block (Markdown / Plain Text / JSON)
- [ ] 文件上传支持（PDF/TXT/MD/DOCX/CSV/图片）
- [ ] / 快捷指令：
  - /clear 清空对话
  - /export 导出对话
  - /save 保存到知识库
  - /analyze 分析选中内容
- [ ] 消息收藏/置顶
- [ ] 对话搜索

---

## 🔮 长期规划

### Phase Skill-3 — AI 生成技能
- [ ] 用自然语言描述需要的技能
  例："帮我做一个钢琴老师备课工具"
- [ ] AI 自动生成表单字段列表 + Prompt 模板
- [ ] 用户确认字段和 Prompt
- [ ] 保存为本地技能
- [ ] 可导出为 .wdskill 分享

### Phase Skill-4 — 安全层
- [ ] 导入技能包只能声明字段和 Prompt
- [ ] 禁止执行任意代码
- [ ] Schema 校验
- [ ] Prompt 模板变量校验
- [ ] 权限声明机制（两级开发者体系）
  - 普通开发者：只能提交配置（表单+Prompt）
  - 认证开发者：可提交 MCP 插件（需人工审核）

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
| v1.0 | AI-Provider Enhancement + Skill-Hub-v1（5+ 内置 Skill）+ Knowledge Vault × Skill Integration + Foundation-Hardening |
| v1.1 | Skill Package Specification Draft / Skill-Validator / AI-Chat-Enhanced |
| v1.2 | AI Generated Skills + Store Preparation |
| v2.0 | Woden Store + 多技能生态 + Skill Package 完整实现 |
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
- **Skill Package (.wdskill) 推迟**：当前阶段不实现导入导出功能，仅维护格式文档。Skill Package 的完整实现将延后至生态成熟时。