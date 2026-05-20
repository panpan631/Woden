import type { FormStep } from "../../../shared/skills/types";

export type FrameworkMode = "build" | "analyze";

export interface BackgroundField {
  id: string;
  label: string;
  required: boolean;
  placeholder: string;
}

export type SkillFormState = Record<string, unknown> & {
  background?: Record<string, string>;
  __mode?: FrameworkMode;
  __modeSelected?: string;
  __backgroundComplete?: string;
};

export const modeNames: Record<FrameworkMode, string> = {
  build: "构建模式",
  analyze: "分析模式",
};

export const OVERALL_SYSTEM_PROMPT = `你是一位资深产品经理顾问，擅长产品战略分析和产品思维框架。
用户正在使用产品思考框架进行产品规划，请根据他们填写的内容进行深度分析。

分析要求：
1. 指出填写内容中的逻辑漏洞或思考盲区
2. 对每个章节给出具体的改进建议
3. 识别最关键的风险点
4. 给出优先级建议

输出格式：使用 Markdown，包含章节标题、要点列表、具体建议。
语言：简体中文。`;

export function chapterSystemPrompt(chapterName: string): string {
  return `你是一位资深产品经理顾问。
用户正在填写产品思考框架的【${chapterName}】章节。
请根据他们填写的内容进行针对性分析。

分析要求：
1. 指出这个章节填写内容的问题和不足
2. 给出具体的补充建议
3. 提供2-3个参考示例

输出格式：简洁的 Markdown，重点突出。
语言：简体中文。`;
}

export function backgroundFields(mode: FrameworkMode): BackgroundField[] {
  if (mode === "build") {
    return [
      { id: "product", label: "产品/方向描述", required: true, placeholder: "一句话说清楚你在做什么，例如：面向门店老板的本地私域订单系统。" },
      { id: "user", label: "目标用户", required: true, placeholder: "写清楚具体人群、使用场景和他们当前怎么解决。" },
      { id: "stage", label: "当前阶段", required: false, placeholder: "想法 / 原型 / 早期用户 / 成长期。" },
      { id: "risk", label: "最大不确定性", required: false, placeholder: "列出你现在最担心被证伪的假设。" },
    ];
  }
  return [
    { id: "name", label: "产品名称/描述", required: true, placeholder: "例如：某款 ToB SaaS / 某个本地生活产品。" },
    { id: "what", label: "产品在做什么", required: true, placeholder: "用业务语言说明它解决什么问题，而不是只列功能。" },
    { id: "user", label: "核心用户群", required: false, placeholder: "写清楚主要用户、购买者、使用者是否一致。" },
    { id: "scale", label: "当前规模/阶段", required: false, placeholder: "例如：早期验证、已商业化、区域扩张、成熟期。" },
    { id: "purpose", label: "分析目的", required: true, placeholder: "例如：找差异化机会、判断是否值得进入、优化增长。" },
    { id: "question", label: "最想搞清楚的问题", required: false, placeholder: "写下你最想让 AI 帮你判断的 1-3 个关键问题。" },
  ];
}

const descriptions: Record<string, string> = {
  f1_pain: "明确痛点的频率、强度、付费意愿和现有替代方案。",
  f1_sol: "说明你准备用什么机制解决痛点，而不只是列功能。",
  f1_ass: "列出最脆弱、最需要验证的 2-3 个核心假设。",
  f2_val: "说明用户得到的可衡量价值，例如省时、增收、降本、避险。",
  f3_raw: "保留用户原话，避免过早翻译成你想做的功能。",
  f4_data: "贴访谈、客服、评论或调研中的原始信息。",
  f5_items: "把需求拆成可排期的具体事项，每行一个。",
  f6_q: "把决策问题写成可以比较的选择题。",
  f7_comp: "写清主要竞品的定位、强项和用户心智。",
  f8_flow: "按用户动作顺序描述主流程。",
  f10_what: "写清异常指标、影响范围和观察口径。",
  f11_funnel: "给出关键漏斗数据，无法量化也写观察判断。",
  f12_deep: "继续追问直到原因能对应到可改变的系统动作。",
  f13_blind: "写出你可能不愿承认但会影响判断的盲区。",
};

const placeholders: Record<string, string> = {
  f1_pain: "例如：用户每天花2小时在表格整理上，但跨部门口径始终不一致...",
  f1_sol: "你打算用什么方式解决这个痛点？核心机制是什么？",
  f1_ass: "列出你认为最脆弱的2-3个假设，例如：用户愿意导入真实数据。",
  f1_good: "为什么现在比半年前/一年后更适合做？",
  f1_risk: "现在入场可能遇到什么结构性阻力？",
  f2_pay: "用户为什么愿意付费？预算来自哪里？",
  f2_fly: "描述获客、使用、留存、传播之间如何互相增强。",
  f3_wk: "用户现在用 Excel、微信群、人工流程还是竞品在凑合？",
  f4_goal: "这轮用户研究最想验证哪一个判断？",
  f5_goal: "当前最重要的是增长、留存、营收、效率还是体验？",
  f6_stuck: "卡住的本质是信息不足、资源冲突、风险不可逆，还是组织意见不一致？",
  f7_gap: "你看到竞品都没覆盖好的用户、场景或价格带是什么？",
  f8_edge: "列出异常状态、权限边界、空数据、失败重试等情况。",
  f10_sus: "你目前怀疑的原因是什么？有什么证据支持或反驳？",
  f11_focus: "最该优化获客、激活、留存、转化还是复购？为什么？",
  f12_init: "不要只写执行不到位，写出你当前的第一层归因。",
  f13_10x: "比你厉害10倍的人可能会指出哪个方向完全不值得做？",
};

export function fieldDescription(fieldId: string): string {
  return descriptions[fieldId] ?? "补充判断依据、真实背景、约束条件和你当前的假设。";
}

export function fieldPlaceholder(fieldId: string, fallback?: string): string {
  return placeholders[fieldId] ?? fallback ?? "请输入你的具体判断、证据和待验证假设。";
}

export function readField(data: SkillFormState, key: string): string {
  const value = data[key];
  return typeof value === "string" ? value : "";
}

export function getBackground(data: SkillFormState): Record<string, string> {
  return data.background && typeof data.background === "object" ? data.background : {};
}

export function isBackgroundComplete(mode: FrameworkMode, background: Record<string, string>): boolean {
  return backgroundFields(mode).every((field) => !field.required || Boolean(background[field.id]?.trim()));
}

export function buildAnalysisPrompt(mode: FrameworkMode, steps: FormStep[], data: SkillFormState, projectName: string): string {
  return buildFullPrompt(mode, steps, data, projectName, true);
}

export function buildChapterPrompt(mode: FrameworkMode, step: FormStep, data: SkillFormState, projectName: string, question: string): string {
  const background = getBackground(data);
  const lines = [`项目：${projectName}`, `模式：${modeNames[mode]}`, "", "【项目背景】"];
  for (const field of backgroundFields(mode)) {
    if (background[field.id]?.trim()) lines.push(`${field.label}：${background[field.id]}`);
  }
  lines.push("", `【当前章节：${step.label}】`);
  for (const field of step.fields) {
    const value = readField(data, field.id);
    if (value.trim()) lines.push(`${field.label}：${value}`);
  }
  lines.push("", `用户问题：${question || "请分析这个章节目前的完整度和改进方向。"}`);
  return lines.join("\n");
}

export function buildFullPrompt(
  mode: FrameworkMode,
  steps: FormStep[],
  data: SkillFormState,
  projectName: string,
  includeInstruction: boolean,
): string {
  const lines = [
    `【产品思考框架 - ${modeNames[mode]}】`,
    `项目名称：${projectName}`,
    `导出时间：${new Date().toLocaleString("zh-CN")}`,
    "",
    "【项目背景】",
  ];
  const background = getBackground(data);
  for (const field of backgroundFields(mode)) {
    if (background[field.id]?.trim()) lines.push(`${field.label}：${background[field.id]}`);
  }
  for (const step of steps) {
    const filled = step.fields.filter((field) => readField(data, field.id).trim());
    if (filled.length === 0) continue;
    lines.push("", `【${step.label}】`);
    for (const field of filled) lines.push(`${field.label}：${readField(data, field.id)}`);
  }
  if (includeInstruction) {
    lines.push(
      "",
      "---",
      "请基于以上内容，作为资深产品经理顾问进行深度分析：",
      "1. 指出逻辑漏洞或思考盲区",
      "2. 对每个章节给出具体改进建议",
      "3. 识别最关键的风险点",
      "4. 给出下一步行动优先级建议",
      "",
      "输出格式：结构化 Markdown。",
      "---",
    );
  }
  return lines.join("\n");
}
