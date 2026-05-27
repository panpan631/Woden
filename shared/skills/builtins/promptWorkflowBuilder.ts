/**
 * Prompt Workflow Builder v0 — Hub Skill Definition
 *
 * Category: AI 工作流
 * Pattern: interactive
 * 
 * Represent AI Workflow Skill without autonomous agent behavior.
 * Renderer-side deterministic transformation — no IPC, no subprocess, no shell.
 * 
 * Behavior:
 *   - User inputs: system prompt, user prompt / task, output style
 *   - Skill outputs: structured prompt package, final combined prompt, reusable workflow block
 * 
 * Runtime behavior:
 *   - no shell
 *   - no subprocess
 *   - no filesystem mutation required
 *   - no autonomous multi-step execution
 *   - renderer-side deterministic transformation only
 */
import type { HubSkillDefinition } from "../types";

const promptWorkflowBuilder: HubSkillDefinition = {
  id: "prompt_workflow_builder",
  name: "提示词工作流构建器 v0",
  description: "输入 system prompt、user prompt 和输出风格，自动生成结构化提示词包、最终组合提示词和开发者工作流模板",
  category: "ai_workflow",
  version: "1.0.0",
  kind: "built-in",
  icon: "workflow",
  inputSchema: {
    fields: [
      {
        id: "systemPrompt",
        label: "系统提示词",
        type: "textarea",
        required: true,
        placeholder: "输入系统级提示词（定义 AI 角色、行为规则、输出约束等）",
      },
      {
        id: "userPrompt",
        label: "用户提示词 / 任务",
        type: "textarea",
        required: true,
        placeholder: "输入用户提示词或具体任务描述",
      },
      {
        id: "outputStyle",
        label: "输出风格",
        type: "select",
        required: false,
        placeholder: "请选择输出风格",
        options: ["结构化详细", "简洁要点", "对话友好", "技术规范"],
      },
    ],
  },
  promptTemplate: {
    structured: `## 结构化提示词包

### 系统提示词
{{systemPrompt}}

### 用户提示词 / 任务
{{userPrompt}}

### 输出风格
{{outputStyle}}

### 组合提示词
[系统]
{{systemPrompt}}

[用户]
{{userPrompt}}

[输出风格]
{{outputStyle}}`,
    final: `[系统]
{{systemPrompt}}

[用户]
{{userPrompt}}

[风格]
{{outputStyle}}`,
    reusable: `## 开发者工作流模板

\`\`\`yaml
version: "1.0"
workflow:
  system_prompt: |
    {{systemPrompt}}
  user_prompt: |
    {{userPrompt}}
  output_style: "{{outputStyle}}"
  steps:
    - role: system
      content: "{{systemPrompt}}"
    - role: user
      content: "{{userPrompt}}"
\`\`\``,
  },
  outputSchema: {
    format: "markdown",
    sections: ["combined", "structured", "reusable"],
  },
};

export default promptWorkflowBuilder;