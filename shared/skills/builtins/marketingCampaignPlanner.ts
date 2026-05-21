import type { HubSkillDefinition } from "../types";

export const marketingCampaignPlanner: HubSkillDefinition = {
  id: "marketing_campaign_planner",
  name: "营销策划师",
  description: "为产品或服务制定完整的营销战役策略，含文案、渠道和KPI建议",
  category: "Marketing",
  version: "1.0.0",
  kind: "built-in",
  icon: "📢",
  inputSchema: {
    fields: [
      { id: "product", label: "产品 / 服务描述", type: "textarea", placeholder: "例：面向初创公司的智能财务SaaS，月费¥299起", required: true },
      { id: "target_audience", label: "目标受众", type: "textarea", placeholder: "例：10-50人规模的科技创业公司创始人/CEO", required: true },
      { id: "channel", label: "首选渠道", type: "select", placeholder: "", required: true, options: ["社交媒体 (小红书/抖音)", "搜索引擎 (百度/Google)", "内容营销 (公众号/博客)", "邮件营销", "付费广告", "KOL/达人合作", "线下活动", "全渠道整合"] },
      { id: "budget", label: "预算范围 (元)", type: "select", placeholder: "", required: true, options: ["< 1万 (零预算)", "1-5万", "5-20万", "20-50万", "> 50万"] },
      { id: "timeline", label: "战役周期", type: "text", placeholder: "例：30天、60天、季度", required: true },
      { id: "brand_voice", label: "品牌风格", type: "text", placeholder: "例：专业可信赖、年轻潮酷、温暖治愈", required: false },
      { id: "competitors", label: "竞争参考", type: "textarea", placeholder: "例：竞品A主打低价、竞品B主打企业级功能", required: false },
    ],
  },
  promptTemplate: `你是一位资深营销策略师。请根据以下信息制定完整的营销战役方案。

## 营销信息
- 产品/服务：{{product}}
- 目标受众：{{target_audience}}
- 首选渠道：{{channel}}
- 预算：{{budget}}
- 战役周期：{{timeline}}
{{#brand_voice}}- 品牌风格：{{brand_voice}}{{/brand_voice}}
{{#competitors}}- 竞争参考：{{competitors}}{{/competitors}}

## 输出要求
请生成一份结构化的营销战役方案，使用 Markdown 格式，必须包含：

1. **战役概述** — 战役名称（有创意）、一句话定位、核心策略
2. **目标受众画像** — 详细用户画像、痛点、消费心理
3. **核心信息** — 3 条关键传播信息，包含具体文案范例
4. **渠道策略** — 各渠道的具体执行方案和时间节奏
5. **内容日历** — 按周/月的内容发布计划
6. **创意内容** — 3-5 个具体的创意点子（含标题和简短脚本）
7. **预算分配** — 按渠道/阶段的预算分配建议表
8. **KPI 与衡量** — 核心指标、各阶段目标值、监测方法
9. **风险与备选方案** — Top 3 风险和应对

实战要求：
- 使用简体中文
- 文案示例可直接使用或稍作修改
- 所有建议必须与预算匹配，不推荐超预算方案
- 渠道策略要具体到发布频率、内容类型
- 提供可复制的文案模板`,
  outputSchema: {
    format: "markdown",
    sections: ["战役概述", "目标受众画像", "核心信息", "渠道策略", "内容日历", "创意内容", "预算分配", "KPI 与衡量", "风险与备选方案"],
  },
};

export default marketingCampaignPlanner;