import type { HubSkillDefinition } from "../types";

export const researchSynthesizer: HubSkillDefinition = {
  id: "research_synthesizer",
  name: "研究整合器",
  description: "整合原始笔记、URL和多源资料，提炼摘要、洞察和行动项",
  category: "Research",
  version: "1.0.0",
  kind: "built-in",
  icon: "🔬",
  inputSchema: {
    fields: [
      { id: "topic", label: "研究主题", type: "text", placeholder: "例：生成式 AI 对企业培训的影响", required: true },
      { id: "raw_notes", label: "原始笔记 / 粘贴内容", type: "textarea", placeholder: "粘贴会议笔记、访谈记录、研究摘录等...", required: true },
      { id: "urls", label: "参考 URL（每行一个）", type: "textarea", placeholder: "https://...", required: false },
      { id: "focus_areas", label: "重点关注维度", type: "textarea", placeholder: "例：市场规模、技术趋势、竞争格局", required: false },
      { id: "target_output", label: "期望输出类型", type: "select", placeholder: "", required: true, options: ["研究摘要", "对比分析", "趋势报告", "文献综述", "决策备忘录"] },
    ],
  },
  promptTemplate: `你是一位资深研究员和分析师。请根据以下资料进行深度整合分析。

## 研究信息
- 研究主题：{{topic}}
- 期望输出：{{target_output}}
{{#focus_areas}}- 重点关注：{{focus_areas}}{{/focus_areas}}

## 原始资料
{{raw_notes}}

{{#urls}}
## 参考 URL
{{urls}}
{{/urls}}

## 输出要求
请生成一份结构化的研究报告，使用 Markdown 格式，必须包含：

1. **摘要** — 3-5 句话概括核心发现
2. **关键洞察** — 3-5 个最重要的洞察，每个附带支撑证据
3. **矛盾与分歧** — 资料中存在冲突或矛盾的观点（如有）
4. **知识空白** — 资料中缺失的重要信息
5. **行动建议** — 基于分析的 3-5 个具体行动建议
6. **进一步研究方向** — 值得深挖的问题

分析要求：
- 使用简体中文
- 对信息进行交叉验证，标记可信度
- 区分事实与观点
- 给出置信度评估（高/中/低）
- 避免简单复述，必须提供综合判断`,
  outputSchema: {
    format: "markdown",
    sections: ["摘要", "关键洞察", "矛盾与分歧", "知识空白", "行动建议", "进一步研究方向"],
  },
};

export default researchSynthesizer;