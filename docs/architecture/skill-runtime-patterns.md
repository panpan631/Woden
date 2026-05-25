# Skill Runtime Pattern 定义 v0

> 本文档定义 Skill 运行时 UI/流程的可复用模式，防止每个 Skill 成为一次性定制 UI。

## 为什么需要 Runtime Pattern

随着 Skill Hub 中 Skill 数量的增长，每个 Skill 的 UI 和交互流程可能各不相同。如果不加约束地开发，会出现以下问题：

- 每个 Skill 的 UI 都是手写的、不可复用的
- 用户面对不同的操作流程感到困惑
- 功能相似的 Skill 呈现完全不同的用户体验
- 难以统一处理权限、确认、预览等通用机制

**核心观察：** Skill 可以有很多，但它们的用户流程只有几类。

## 四种 Runtime Pattern

所有 Skill 都应该归类到以下四种 Runtime Pattern 之一。

### 1. Interactive（交互式）

```
用户输入 → AI 处理 → 可编辑结果 / 保存输出
```

这是最简单、最通用的模式。用户提供输入，AI 处理后会展示可编辑的结果或保存输出。**不涉及文件系统或系统操作。**

典型例子：
- 产品经理文档生成
- 教案生成
- 文案改写
- AI 分析类 Skill

属性特征：
- 使用 AI：是
- 需要 Runtime Preview：否（默认）
- 需要用户确认：否（默认）
- 需要 Runtime 权限：否

### 2. File Pipeline（文件流程）

```
文件/文件夹输入 → Runtime Preview → 用户确认 → 输出文件
```

这种模式以文件或文件夹为输入，通过 Runtime Preview 展示将要进行的操作，用户确认后产生输出文件。**总是涉及文件系统操作。**

典型例子：
- PDF 批量重命名
- Markdown 转 Word
- 文本文件合并
- 图片转换

属性特征：
- 使用文件：是
- 产生文件：是
- 修改文件：是
- 需要 Runtime Preview：是
- 需要用户确认：是
- 需要 Runtime 权限：是

### 3. Hybrid（混合式）

```
文件/知识输入 + AI 解读 → Runtime Preview → 输出
```

结合文件/知识输入与 AI 解读。AI 处理输入后产生可保存为文件的输出。结果通过 Runtime Preview 展示，用户确认后输出。

典型例子：
- 参考课件生成新课件
- 数据报表分析
- 知识库资料整理

属性特征：
- 使用 AI：是
- 使用文件：是
- 产生文件：是
- 不修改原始文件
- 需要 Runtime Preview：是
- 需要用户确认：是
- 需要 Runtime 权限：是（当产生文件时）

### 4. Launcher（启动器）

```
工作区/工具启动器 → 状态/日志/结果
```

启动工作区工具、外部程序或本地脚本。启动后展示状态/日志/结果。**如果需要启动本地程序或脚本，需要用户确认和 Runtime 权限。**

典型例子：
- 启动开发服务
- 打开目录
- 打开 Terminal
- 启动本地脚本入口

属性特征：
- 不需要 AI
- 不需要文件操作
- 需要 Runtime Preview：是（启动本地程序时）
- 需要用户确认：是
- 需要 Runtime 权限：是

## 边界规则

### 打开 Skill ≠ 执行 Runtime

这是一个关键协议约束：

- **打开一个 Skill** 只意味着用户看到 Skill 的 UI（输入表单、说明等）
- **执行 Runtime** 意味着实际的文件系统操作、进程启动、AI 调用等
- Runtime Pattern 分类只影响 UI 流程的展示
- Pattern 分类**不得授予**执行权限

### Runtime Preview / Confirmation

Runtime Preview 和用户确认**只在需要系统执行时出现**：

- Interactive 模式通常不需要 Preview 或 Confirmation（纯 AI 对话）
- File Pipeline 模式始终需要 Preview + Confirmation（文件操作有影响）
- Hybrid 模式始终需要 Preview + Confirmation（产生输出文件）
- Launcher 模式需要 Preview + Confirmation（启动外部程序）

### Pattern 分类是协议层，非执行层

```
Pattern Classification (shared/skillRuntimePattern.ts)
        ↓ 仅影响 UI 流程
Skill Detail UI 按 Pattern 套骨架
        ↓
Runtime Preview 层（如果需要）
        ↓
Runtime 执行层（如果需要，且用户已确认）
```

Pattern 分类不创建 RuntimePlan、不创建 SafeTaskSpec、不授予任何执行权限。

## 后续 Skill Detail UI 应按 Pattern 套骨架

当后续构建具体 Skill 详情页时，应根据 Pattern 选择骨架 UI：

- **Interactive** → 对话式输入框 + AI 输出展示区
- **File Pipeline** → 文件选择器 + Preview 表格 + 确认按钮
- **Hybrid** → 文件选择器/知识引用 + AI 分析展示 + Preview + 确认
- **Launcher** → 启动按钮 + 状态指示器 + 日志输出区

这样，新增 Skill 时只需提供配置（对应的 Pattern + 具体参数），UI 自动匹配对应骨架。

## 后续可能的扩展

### Workflow（工作流） — 暂不实现

多步骤链式流程。多个 Pattern 组合成一个完整流程。例如：
1. 第一步：Interactive（AI 分析）
2. 第二步：File Pipeline（生成文件）
3. 第三步：Launcher（打开生成的目录）

这个模式在 v0 中不实现，等 v1 阶段通过 Choreographer/Orchestrator 模式引入。