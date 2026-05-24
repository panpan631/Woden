# Woden — Product Overview

## What is Woden?

A smart productivity tool built with Electron, React, and TypeScript to help you manage your workspace data, launch tools, evaluate AI prompts, and more. The application bridges the gap between raw workspace context and actionable tool execution — enabling AI-assisted workflows that actually run.

## Who is it for?

- **Power users** working across multiple tools/apps who want AI-guided automations
- **Developers & QA engineers** who want to quickly build, test, and refine AI workflows
- **Anyone** who uses AI chat alongside real-world tool execution and wants to keep everything synced

---

## Key Features

### AI Assistant
- **AI Conversation System**: Persistent chat conversations with workspace context support.
  - Per-workspace and workspace-less conversations.
  - Message history with auto-title generation from first user message.
  - Last-active conversation restoration on window open.
  - **Phase Workspace-AI — Workspace-Scoped AI Conversations**:
    - Each workspace has independent AI conversations with isolated history.
    - Opening workspace AI automatically binds the conversation to `workspaceId`.
    - Workspace Context (name, description, tags, files, tools) auto-injected as system prompt.
    - Conversations from different workspaces are completely isolated from each other.
  - **Token and Cost Tracking**: Each assistant message stores token usage and estimated USD cost. Aggregate usage is computed at the conversation level and displayed compactly in the AI workspace UI.
  - **Conversation Export**: Export conversation history to **Markdown (.md)**, **Plain Text (.txt)**, or **JSON (.json)** via the export button in the conversation header.
- **AI Provider Abstraction**: ✅ Multi-provider system supporting **6 AI providers**: DeepSeek, OpenAI, Anthropic, Gemini, OpenRouter, and Ollama (27 models). Provider settings page with create/edit/enable/disable/set-default/test connection. API keys encrypted at rest.
- **Model Switching**: Per-conversation model selection across all supported providers (27 models grouped by provider). Selected model persists across sessions and is inherited by new conversations.
- **Context Building**: Automatic workspace context assembly from project files, app search results, and tool definitions.

### Vault (Knowledge Base)
- A searchable, taggable note repository with full CRUD operations.
- Supports content highlighting, tag editing, and CSV/JSON export.

### Workspace Runtime
Woden 的工作空间是一个可执行的运行时上下文，而不仅仅是项目的快捷方式。

每一个工作空间包含六类可配置资源：

- **URL 工具**：一键在浏览器中打开常用网页
- **文件工具**：快速打开文档、电子表格或其他本地文件
- **文件夹工具**：在资源管理器中打开项目文件夹
- **程序工具**：启动已安装的应用程序（支持自动检测与快捷方式解析）
- **命令工具**：通过命令行执行任意操作
- **脚本工具**：运行 .bat / .ps1 / .py / .js 等本地脚本

**运行时特性**：
- **工作空间启动执行**：点击「启动」自动执行所有标记为「自动运行」的工具，打开所有配置的 URL、文件和文件夹
- **自动启动工具**：每个工具可独立设置 autoStart 标记，启动时并行执行
- **手动工具执行**：工作空间卡片上的工具按钮支持单击手动运行
- **工具可见性扩展**：卡片列出前 2 个工具 + 「+更多」展开按钮
- **工具持久化**：工具配置随工作空间保存，下次启动沿用
- **工作空间编辑 / 删除**：支持复制、导出/导入、编辑和删除工作空间

### Workspace Dialog Flow
新建和编辑工作空间使用弹窗式 4 步向导：

1. **基本信息**：名称（必填）、描述（可选）
2. **项目路径**：本地文件夹路径 + 启动时自动打开文件夹的开关（均为可选）
3. **资源与工具**：配置 URL / 文件 / 文件夹 / 程序 / 命令 / 脚本，每项支持自动运行标记
4. **AI 上下文**：为 AI 助手提供项目背景知识（可选）

- 项目路径和 AI 上下文均为可选，留空不影响保存
- 工具系统支持启动时自动运行，也支持手动单独触发

### Platform Integration
- Windows, macOS, and Linux support via modular platform adapters.
- Windows Registry app scanning for installed application detection.

### Runtime System
- Secure sandboxed execution environment for running external scripts.
- Event bus for inter-process communication and state management.

### Built-in Tools
- **App Search**: Ranked app search with alias support and fuzzy matching.
- **File Parser**: Extract text from PDFs, DOCX, and other document formats.
- **URL Parser**: Intelligent URL resolution and validation.
- **Tool Validator**: Parameter type checking, required field validation, and guard clauses.

---

## Block-Based AI Output

Every AI response in Woden is composed of one or more **Blocks** — independent, actionable knowledge units.

Each Block supports:
- **Copy** — Copy block content independently
- **Save to Knowledge Vault** — Persist block as a searchable vault note
- **Save to Skill Step** — Attach block content to a specific Skill project step
- **Export** — Export block in Markdown, Plain Text, or JSON format

Future capabilities (Phase AI-Chat-Enhanced):
- Tags and categorization
- Rating and feedback
- Workspace file links and references

### Core Philosophy

```
AI Output → Structured Blocks → Knowledge Vault → Skills → Reusable Assets
```

This is Woden's key differentiator from ChatGPT, Claude, Gemini, and other generic AI chat tools. Instead of treating AI output as a monolithic message, Woden segments responses into granular, reusable blocks that feed directly into the user's knowledge base and skill workflows.

---

## 产品定位：AI Workspace Runtime

Woden 正在从一个「工作空间启动器」演进为一个**本地优先的 AI Workspace Runtime**。

### 核心模型

```
Workspace = 项目上下文 + 工具集 + AI 上下文
```

- **项目上下文**：本地文件夹路径、名称、描述
- **工具集**：URL / 文件 / 文件夹 / 程序 / 命令 / 脚本，每项可独立配置自动运行
- **AI 上下文**：注入到 AI 对话中的项目背景知识

### 运行时执行模型

工作空间是可执行的：

- **启动执行**：点击「启动」时，所有 autoStart 工具并行执行，URL / 文件 / 文件夹一并打开
- **自动运行**：每个工具设置 autoStart 标记后，随工作空间启动自动触发
- **手动执行**：卡片上的工具按钮支持随时单击运行
- **资源与工具统一**：六种工具类型共享同一个 ToolBuilder 编辑界面，统一了创建工作流的体验

### 当前非目标

Woden 当前**不追求**以下方向：

- 自主编程 agent（不是编码工具）
- 向量数据库 / RAG（没有语义索引）
- 语义索引 / 全文搜索 AI（不是知识检索系统）
- 多 agent 编排（不是多智能体框架）

### 产品演进

```
工作空间启动器 → AI Workspace Runtime
  (v8)              (v9 → v1.0)
```

长期愿景：本地优先的 AI Skill Workspace — 用户可以安装、导入和运行面向岗位/场景的技能工作流，用 AI 完成具体工作。

### 与现有平台的区别

| 类型 | 代表产品 | WD 避免的问题 | WD 的替代方案 |
|------|----------|--------------|--------------|
| 自动化工作流 | n8n / Zapier | 节点编排复杂，普通用户难上手 | 开箱即用的技能模板 |
| AI 应用平台 | Dify / Flowise | 要求用户"开发 AI 应用" | 直接完成工作，无需开发 |
| Agent 框架 | LangGraph | 复杂控制流，面向开发者 | 结构化表单+Prompt，面向普通用户 |
| 企业流程平台 | Power Automate | 重云端、重权限、重企业流程 | 本地优先，个人工作资产沉淀 |

### WD 核心差异化

- 本地优先，桌面端
- 个人工作资产沉淀
- AI 工作台 + Knowledge Vault
- 可安装 Skill，岗位/场景导向
- 开箱即用，普通用户无需配置

### v1.0 差异化优势

- **Multi-Provider AI Support** — 发布关键能力。用户可选择自己的首选 AI Provider（OpenAI / Anthropic / Gemini / DeepSeek 等），支持自动 fallback 和健康检查。
- **Knowledge Vault × Skill Integration** — 核心差异化。AI 输出可保存到知识库，Skill 可引用知识库内容，形成 AI 资产沉淀闭环。
- **Phase Skill-Hub-v1** — 采纳关键。PM、Writing、Research、Coding、Marketing 等多场景内置技能（5 个以上高质量 Skill），开箱即用。
- **Skill Package 是未来生态功能** — 当前阶段不实现 .wdskill 导入导出，仅维护格式文档。完整的技能包生态将在 v2.0 时推出。

### Skill 的形态

结构化表单 + Prompt 模板 + AI 调用 + 保存/导出
不是任意代码插件，不是复杂流程引擎

### v1.0 发布时最低标准

- 侧边栏有"技能中心"一级入口
- 内置 PM 思考框架，开箱即用
- 填表 → AI 分析 → 保存结果 → 导出
- 普通用户无需任何说明即可上手

---

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed architecture decisions, module hierarchy, and data flow.

## Project Status

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for current version, completed phases, and validation results.

## Next Steps

See [NEXT_STEPS.md](NEXT_STEPS.md) for the planned roadmap and upcoming phases.

---

> **Current Phase**: v9 Knowledge Vault × Skill Integration — 知识库与技能联动 ✅