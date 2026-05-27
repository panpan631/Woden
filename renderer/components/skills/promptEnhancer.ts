/**
 * promptEnhancer.ts — Deterministic local prompt enhancement rules.
 *
 * This module enhances rough user input into AI-ready prompts WITHOUT any AI API calls.
 * All rules are deterministic keyword-based string transformations.
 *
 * Authority constraints:
 *   - renderer-side only (no IPC, no main process)
 *   - zero shell / zero subprocess / zero filesystem
 *   - no AI API calls
 */

// ── Enhancement rules ───────────────────────────────────────────────────────

interface EnhancementRule {
  keywords: RegExp[];
  dimensions: string[];
}

const RULES: EnhancementRule[] = [
  // Education / school comparison
  {
    keywords: [/国际学校/, /学校/, /选学校/, /择校/, /教育规划/, /升学/],
    dimensions: [
      "费用与长期成本",
      "课程体系（IB/AP/A-Level）",
      "升学方向",
      "学习压力",
      "孩子适配度",
      "家庭投入",
      "风险提醒",
      "结构化对比表",
      "最后给出建议",
    ],
  },
  // Review / feedback analysis
  {
    keywords: [/差评/, /用户反馈/, /评论/, /评价/, /投诉/, /口碑/],
    dimensions: [
      "高频问题统计",
      "严重程度分类",
      "用户情绪",
      "优先修复项",
      "证据引用",
      "行动建议",
    ],
  },
  // Content / script / social media
  {
    keywords: [/视频/, /脚本/, /小红书/, /短视频/, /抖音/, /文案/, /内容创作/],
    dimensions: [
      "开头钩子",
      "口语化表达",
      "节奏结构",
      "分镜/段落",
      "结尾行动引导",
    ],
  },
  // Code / programming
  {
    keywords: [/代码/, /编程/, /函数/, /bug/, /重构/, /代码审查/, /debug/, /调试/],
    dimensions: [
      "问题描述",
      "当前实现",
      "预期行为",
      "约束条件",
      "测试建议",
      "性能考量",
    ],
  },
  // Meeting / discussion / brainstorming
  {
    keywords: [/会议/, /讨论/, /头脑风暴/, /创意/, /计划/, /规划/],
    dimensions: [
      "背景",
      "目标",
      "参与角色",
      "时间线",
      "关键决策",
      "行动项",
    ],
  },
];

// ── Fallback enhancement ────────────────────────────────────────────────────

const FALLBACK_DIMENSIONS = [
  "背景",
  "目标",
  "约束",
  "输出格式",
  "检查清单",
  "下一步建议",
];

// ── Detect matching dimensions ──────────────────────────────────────────────

/**
 * Detect enhancement dimensions based on user input content.
 * Returns matched dimensions from the first matching rule, or fallback dimensions.
 */
export function detectDimensions(input: string): string[] {
  const lower = input.toLowerCase();

  for (const rule of RULES) {
    for (const pattern of rule.keywords) {
      if (pattern.test(lower)) {
        return rule.dimensions;
      }
    }
  }

  return FALLBACK_DIMENSIONS;
}

// ── Build system prompt enhancement suffix ─────────────────────────────────

/**
 * Build a system prompt suffix that instructs the AI to analyze along specific dimensions.
 * This is a deterministic template — no AI call.
 */
export function buildSystemEnhancementSuffix(input: string): string {
  const dimensions = detectDimensions(input);

  if (dimensions.length === 0) return "";

  const dimensionLines = dimensions
    .map((d, i) => `${i + 1}. ${d}`)
    .join("\n");

  return `

---

**分析维度要求：**
请从以下维度进行回答：
${dimensionLines}

**约束：**
- 不要只说优点
- 必须分析潜在风险
- 输出结构化内容
- 最后给出明确建议/结论`;
}

// ── Main enhancement function ───────────────────────────────────────────────

/**
 * Enhance a raw system prompt with deterministic dimensions.
 * This is purely string-based — no AI calls.
 *
 * Example:
 *   Input: "角色与规则：\n帮我分析国际学校"
 *   Output: "角色与规则：\n帮我分析国际学校\n\n---\n\n**分析维度要求：**..."
 */
export function enhanceSystemPrompt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  return trimmed + buildSystemEnhancementSuffix(trimmed);
}

/**
 * Enhance a raw user prompt with task refinement.
 * Appends requirement for structured output and constraints.
 */
export function enhanceUserPrompt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;

  const dimensions = detectDimensions(trimmed);

  // If we have matched dimensions, append structured output requirement
  if (dimensions.length > 0 && dimensions !== FALLBACK_DIMENSIONS) {
    return `${trimmed}

请按照上述维度逐一分析，输出结构化对比，最后给出建议。`;
  }

  // Fallback: add generic structure requirement
  return `${trimmed}

请以结构化的方式输出，包含背景分析、具体方案和可执行建议。`;
}

/**
 * Generate a final enhanced combined prompt.
 * This is the prompt that will be displayed in "可直接发送给 AI" section.
 */
export function buildEnhancedFinalPrompt(systemPrompt: string, userPrompt: string, style: string): string {
  const enhancedSystem = enhanceSystemPrompt(systemPrompt);
  const enhancedUser = enhanceUserPrompt(userPrompt);

  let styleNote = "";
  if (style === "structured") {
    styleNote = "\n\n**输出风格：** 结构化详细，使用 Markdown 格式，包含标题和列表。";
  } else if (style === "concise") {
    styleNote = "\n\n**输出风格：** 简洁要点，每条不超过 2 句话。";
  } else if (style === "friendly") {
    styleNote = "\n\n**输出风格：** 对话友好，语气亲切自然。";
  } else if (style === "technical") {
    styleNote = "\n\n**输出风格：** 技术规范，精确严谨，包含必要的技术细节。";
  }

  return `[系统]
${enhancedSystem}

[用户]
${enhancedUser}${styleNote}`;
}