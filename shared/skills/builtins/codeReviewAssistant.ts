import type { HubSkillDefinition } from "../types";

export const codeReviewAssistant: HubSkillDefinition = {
  id: "code_review_assistant",
  name: "代码审查助手",
  description: "审查源码，识别问题、安全隐患和重构机会，给出具体改进建议",
  category: "Coding",
  version: "1.0.0",
  kind: "built-in",
  icon: "🔍",
  inputSchema: {
    fields: [
      { id: "source_code", label: "源代码（粘贴）", type: "textarea", placeholder: "粘贴需要审查的完整代码...", required: true },
      { id: "language", label: "编程语言", type: "select", placeholder: "", required: true, options: ["TypeScript", "JavaScript", "Python", "Go", "Rust", "Java", "C#", "C++", "SQL", "其他"] },
      { id: "review_focus", label: "审查重点", type: "select", placeholder: "", required: true, options: ["全面审查", "安全性", "性能", "可维护性", "最佳实践", "Bug 排查"] },
      { id: "context", label: "代码上下文（可选）", type: "textarea", placeholder: "描述这段代码的用途、项目背景、特殊约束等...", required: false },
    ],
  },
  promptTemplate: `你是一位资深代码审查员。请对以下代码进行专业审查。

## 审查信息
- 语言：{{language}}
- 审查重点：{{review_focus}}
{{#context}}- 上下文：{{context}}{{/context}}

## 源代码
\`\`\`
{{source_code}}
\`\`\`

## 输出要求
请生成一份结构化的代码审查报告，使用 Markdown 格式，必须包含：

1. **总体评价** — 2-3 句话概述代码质量
2. **发现的问题** — 按严重程度（🔴严重 → 🟡中等 → 🟢建议）分类列出
3. **安全问题** — 所有潜在的安全漏洞（注入、XSS、敏感数据泄露、权限缺陷等）
4. **性能问题** — 可优化的性能瓶颈
5. **重构建议** — 有具体代码示例的改进方案
6. **最佳实践对照** — 与语言/框架最佳实践的差距
7. **测试建议** — 应该补充的测试用例

审查要求：
- 每个问题必须包含：问题描述、影响、修复建议、修复代码示例
- 使用简体中文
- 引用具体的行号（如有）
- 对不确定的项标注"待确认"
- 保持建设性，不仅指出问题也给出改进路径`,
  outputSchema: {
    format: "markdown",
    sections: ["总体评价", "发现的问题", "安全问题", "性能问题", "重构建议", "最佳实践对照", "测试建议"],
  },
};

export default codeReviewAssistant;