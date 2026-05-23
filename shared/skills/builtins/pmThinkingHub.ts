import type { HubSkillDefinition } from "../types";

/**
 * HubSkillDefinition for 产品思考框架.
 * This provides the runtime hub-level metadata:
 *   - inputSchema for dynamic form rendering
 *   - promptTemplate for AI generation
 *   - outputSchema describing the expected output format
 *
 * The full SkillConfig (modes, formSteps, per-mode templates) lives in pmThinking.ts
 * and is loaded lazily by SkillTabContentViewer.
 */
export const pmThinkingHub: HubSkillDefinition = {
  id: "pm_thinking",
  name: "产品思考框架",
  description: "产品经理全流程思考工具，覆盖构建与分析两种模式",
  category: "产品",
  version: "1.0.0",
  kind: "built-in",
  icon: "sparkles",
  inputSchema: {
    fields: [
      { id: "b_product", label: "产品 / 方向描述", type: "textarea", required: true },
      { id: "b_user", label: "目标用户", type: "textarea", required: true },
      { id: "b_stage", label: "当前阶段", type: "textarea" },
      { id: "b_pain", label: "底层痛点", type: "textarea" },
      { id: "b_comp", label: "主要竞品", type: "textarea" },
      { id: "b_risk", label: "最大不确定性", type: "textarea" },
      { id: "a_name", label: "产品名称 / 描述", type: "text", required: true },
      { id: "a_what", label: "这个产品在做什么", type: "textarea", required: true },
      { id: "a_user", label: "核心用户群", type: "textarea" },
      { id: "a_scale", label: "当前规模 / 阶段", type: "textarea" },
      { id: "a_why", label: "分析目的", type: "textarea", required: true },
      { id: "a_question", label: "最想搞清楚的问题", type: "textarea" },
    ],
  },
  promptTemplate: {
    default:
      `你是一位资深产品经理和行业分析师。请根据用户提供的产品信息，进行深度的产品思考分析。

{{#b_product}}
## 产品方向
{{b_product}}
{{/b_product}}

{{#b_user}}
## 目标用户
{{b_user}}
{{/b_user}}

{{#b_stage}}
## 当前阶段
{{b_stage}}
{{/b_stage}}

{{#b_pain}}
## 底层痛点
{{b_pain}}
{{/b_pain}}

{{#b_comp}}
## 主要竞品
{{b_comp}}
{{/b_comp}}

{{#b_risk}}
## 最大不确定性
{{b_risk}}
{{/b_risk}}

{{#a_name}}
## 产品名称
{{a_name}}
{{/a_name}}

{{#a_what}}
## 产品服务描述
{{a_what}}
{{/a_what}}

{{#a_user}}
## 核心用户群
{{a_user}}
{{/a_user}}

{{#a_scale}}
## 当前规模/阶段
{{a_scale}}
{{/a_scale}}

{{#a_why}}
## 分析目的
{{a_why}}
{{/a_why}}

{{#a_question}}
## 最想搞清楚的问题
{{a_question}}
{{/a_question}}

请从以下角度进行分析：
1. 产品定位与市场时机
2. 商业模式设计
3. 需求分析与验证
4. 用户研究与洞察
5. 优先级与Roadmap
6. 方案决策建议
7. 竞品与差异化
8. 增长与留存策略
9. 关键风险与缓解方案

输出一份结构化的产品分析报告。`,
  },
  outputSchema: {
    format: "markdown",
    sections: ["产品定位", "商业模式", "需求分析", "用户洞察", "优先级", "方案建议", "竞品分析", "增长策略", "风险分析"],
  },
};

export default pmThinkingHub;