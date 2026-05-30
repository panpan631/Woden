# Woden

## AI 工作台 · 知识库 · 工作空间

Woden 是一款本地优先（Local First）的 AI 工作平台。

通过整合 AI 对话、知识库、文档分析与工作空间启动器，帮助用户建立自己的本地 AI 工作环境。

所有数据默认保存在本地设备。

---

# 项目定位

Woden 旨在解决以下问题：

* AI 对话分散
* 知识管理混乱
* 文档分析效率低
* 开发与办公环境启动繁琐

通过统一界面完成：

* AI 对话
* 知识库管理
* 文档分析
* 工作环境启动

---

# 当前版本

Version: 1.0.0

当前版本已具备独立发布能力。

支持：

* Windows 10
* Windows 11

---

# 核心功能

## 1. AI 工作台

统一的 AI 对话中心。

主要功能：

* 多会话管理
* 对话保存
* 对话导出
* 历史记录
* 模型切换
* 上下文引用
* 知识库引用

支持：

* OpenAI
* DeepSeek
* OpenRouter
* OpenAI Compatible API

---

## 2. 知识库

本地知识管理系统。

支持格式：

* PDF
* DOCX
* XLSX
* PPTX
* TXT
* Markdown
* CSV
* JSON

功能：

* 文件导入
* 文件解析
* 全文查看
* AI 分析
* 文件重解析
* 本地管理

说明：

PDF 解析已适配新版 pdf-parse。

---

## 3. 工作空间

一键启动工作环境。

支持：

* 应用程序
* 可执行文件
* 文件夹
* 启动延迟
* 自动启动

适用于：

* 开发环境
* 办公环境
* 项目环境

---

# 数据存储

默认位置：

```text
%APPDATA%\woden
```

存储内容：

* AI 配置
* API Key
* 工作空间
* 知识库
* 对话历史
* 应用设置

安装版与开发版共享同一数据目录。

---

# 数据安全

所有用户数据默认本地存储。

包括：

* API Key
* 知识库
* 对话记录
* 工作空间

Woden 不提供模型服务。

文档内容仅会发送至用户自行配置的 AI 服务商。

---

# 已完成

✓ AI 工作台

✓ 多模型支持

✓ 对话保存

✓ 知识库

✓ PDF 解析

✓ Word 解析

✓ Excel 解析

✓ PowerPoint 解析

✓ 文档全文查看

✓ AI 文档分析

✓ 工作空间启动器

✓ 设置中心

✓ Windows 安装包

✓ 本地数据持久化

---

# 当前架构

核心模块：

```text
Renderer
 ├─ AI Workspace
 ├─ Knowledge Base
 ├─ Workspace Launcher
 └─ Settings

Main Process
 ├─ IPC
 ├─ Database
 ├─ AI Provider
 └─ File Parsing

Storage
 ├─ Workspace
 ├─ Knowledge
 ├─ Conversations
 └─ Settings
```

---

# 已废弃模块

以下内容已进入清理阶段：

* Skill Center UI
* Runtime Prototype
* 历史实验功能

这些模块不属于当前产品核心能力。

---

# 下一阶段计划

## v1.1

计划：

* 文件夹知识库
* 批量导入
* OCR 增强
* 搜索优化

---

## v1.2

计划：

* 多知识库管理
* 检索增强
* 知识库搜索

---

## v2.0

计划：

* macOS 版本
* 插件扩展
* 工作流增强

---

# GitHub 发布信息

Repository:

Woden

Description:

AI Workspace, Knowledge Base and Local-First Productivity Platform.

Release:

v1.0.0

Assets:

* Source Code
* Windows Installer

---

# 维护说明

当前稳定模块：

1. AI 工作台
2. 知识库
3. 工作空间

后续维护应优先保证：

* 数据兼容性
* 知识库稳定性
* AI 对话稳定性

避免对数据库结构进行大规模重构。

优先修复问题，再扩展功能。

---

# License

MIT License
