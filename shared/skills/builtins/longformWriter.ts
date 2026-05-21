import type { HubSkillDefinition } from "../types";

export const longformWriter: HubSkillDefinition = {
  id: "longform_writer",
  name: "长文撰写",
  description: "根据主题、受众和风格要求，生成结构化长文，含标题、摘要和要点",
  category: "Writing",
  version: "1.0.0",
  kind: "built-in",
  icon: "✍️",
  inputSchema: {
    fields: [
      { id: "topic", label: "主题 / 标题", type: "text", placeholder: "例：远程办公如何影响团队创造力", required: true },
      { id: "tone", label: "语气风格", type: "select", placeholder: "", required: true, options: ["专业正式", "轻松博客", "学术论文", "新闻稿", "社交媒体"] },
      { id: "audience", label: "目标读者", type: "text", placeholder: "例：中小企业的团队管理者", required: true },
      { id: "length", label: "期望篇幅", type: "select", placeholder: "", required: true, options: ["短文 (500-800字)", "中篇 (1500-2500字)", "长文 (3000-5000字)"] },
      { id: "seo_keywords", label: "SEO 关键词（可选）", type: "text", placeholder: "例：远程办公、团队管理、创造力", required: false },
      { id: "additional", label: "额外要求 / 参考资料", type: "textarea", placeholder: "例：需要引用某篇研究、希望包含案例", required: false },
    ],
  },
  promptTemplate: `你是一位资深内容撰稿人。请根据以下要求撰写一篇结构化文章。

## 写作要求
- 主题：{{topic}}
- 语气风格：{{tone}}
- 目标读者：{{audience}}
- 期望篇幅：{{length}}
{{#seo_keywords}}- SEO 关键词：{{seo_keywords}}{{/seo_keywords}}
{{#additional}}- 额外要求：{{additional}}{{/additional}}

## 输出格式
请使用 Markdown 格式，包含：

1. **标题** — 有吸引力的主标题 + 可选副标题
2. **摘要** — 2-3 句话概述全文核心观点
3. **正文** — 多级标题结构，逻辑清晰
4. **要点总结** — 3-5 个核心要点（bullet points）
5. **行动建议** — 给读者的 2-3 条 actionable 建议
6. **参考来源** — 如果涉及，列出引用来源

写作要求：
- 使用简体中文
- 开头有钩子，吸引读者继续阅读
- 数据或案例要具体
- 段落短小，每段 3-5 句
- 避免空洞套话，保持信息密度`,
  outputSchema: {
    format: "markdown",
    sections: ["标题", "摘要", "正文", "要点总结", "行动建议", "参考来源"],
  },
};

export default longformWriter;