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
- **AI Provider Abstraction**: Pluggable provider system (DeepSeek, with extensibility for others).
- **Model Switching**: Per-conversation model selection between **DeepSeek Chat** (通用对话) and **DeepSeek Reasoner** (推理增强). Selected model persists across sessions and is inherited by new conversations.
- **DeepSeek Integration**: Full chat completion support with streaming, system prompts, and error handling.
- **Context Building**: Automatic workspace context assembly from project files, app search results, and tool definitions.

### Vault (Knowledge Base)
- A searchable, taggable note repository with full CRUD operations.
- Supports content highlighting, tag editing, and CSV/JSON export.

### Workspace Management
- Launch, browse, and manage workspaces with ease.
- Auto-detection of installed apps and app aliases for intelligent tool launching.

### Tool Execution
- Build, validate, and run custom tool definitions.
- Tool runners support parameterized execution with validation and error recovery.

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

## 产品定位补充：AI Skill Workspace

Workspace Drawer 不定位为通用自动化平台，也不定位为 AI 应用开发平台。

**长期定位：本地优先的 AI Skill Workspace**
用户可以安装、导入和运行面向岗位/场景的技能工作流，用 AI 完成具体工作。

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

### Skill 的形态

结构化表单 + Prompt 模板 + AI 调用 + 保存/导出
不是任意代码插件，不是复杂流程引擎

### v1.0 发布时 Skill Hub 最低标准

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

> **Current Phase**: v9 Phase Workspace-AI — 工作空间级 AI 对话
> **Supported Models**: DeepSeek Chat, DeepSeek Reasoner（更多 Provider 规划中）