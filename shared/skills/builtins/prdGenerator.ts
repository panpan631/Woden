import type { HubSkillDefinition } from "../types";

export const prdGenerator: HubSkillDefinition = {
  id: "prd_generator",
  name: "PRD 生成器",
  description: "将产品想法转化为结构化 PRD 文档，包含用户故事、成功指标和风险分析",
  category: "PM",
  version: "1.0.0",
  kind: "built-in",
  icon: "📋",
  inputSchema: {
    fields: [
      { id: "product_idea", label: "产品想法 / 功能名称", type: "text", placeholder: "例：用户勋章系统", required: true },
      { id: "target_users", label: "目标用户", type: "textarea", placeholder: "例：内容创作者、活跃社区成员", required: true },
      { id: "goals", label: "核心目标 / 要解决的问题", type: "textarea", placeholder: "例：提升创作者留存率 15%", required: true },
      { id: "constraints", label: "约束条件", type: "textarea", placeholder: "例：Q3 内上线、3 人前端团队", required: false },
      { id: "context", label: "补充背景", type: "textarea", placeholder: "例：竞品已有的功能、用户反馈摘要", required: false },
    ],
  },
  promptTemplate: `你是一位资深产品经理。请根据以下输入生成一份完整的 PRD 文档。

## 输入信息
- 产品想法：{{product_idea}}
- 目标用户：{{target_users}}
- 核心目标：{{goals}}
{{#constraints}}- 约束条件：{{constraints}}{{/constraints}}
{{#context}}- 补充背景：{{context}}{{/context}}

## 输出要求
请生成一份结构化 PRD，使用 Markdown 格式，必须包含以下章节：

1. **产品概述** — 一句话描述 + 要解决的核⼼问题
2. **目标用户** — 用户画像、使用场景、用户旅程
3. **功能需求** — 按 P0/P1/P2 优先级排列的功能列表
4. **用户故事** — 至少 5 个标准格式用户故事（As a... I want... so that...）
5. **成功指标** — 可量化的 KPI（至少 3 个）
6. **非功能需求** — 性能、安全、兼容性等
7. **风险与假设** — Top 3 风险及缓解方案
8. **发布计划** — 分阶段交付建议

使用简体中文，保持专业、具体、可执行。`,
  outputSchema: {
    format: "markdown",
    sections: ["产品概述", "目标用户", "功能需求", "用户故事", "成功指标", "非功能需求", "风险与假设", "发布计划"],
  },
};

export default prdGenerator;