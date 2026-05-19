# Workspace Drawer — Product Overview

## What is Workspace Drawer?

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

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed architecture decisions, module hierarchy, and data flow.

## Project Status

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for current version, completed phases, and validation results.

## Next Steps

See [NEXT_STEPS.md](NEXT_STEPS.md) for the planned roadmap and upcoming phases.

---

> **Current Phase**: v9 Phase 2-D-5 completed — First Run Onboarding  
> **Supported Models**: DeepSeek Chat, DeepSeek Reasoner  
> **Total Tests**: 486+ passing
