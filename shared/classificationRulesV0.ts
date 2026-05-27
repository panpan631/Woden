/**
 * Classification Rules v0
 *
 * Deterministic local mapping for categorizing user skill requests.
 * No AI, no network calls, no execution.
 *
 * Ownership: shared/ only — pure functions, no side effects.
 */

// ── Classification category ──────────────────────────────────────────────────

export type ClassificationCategory =
  | "ai_workflow"          // 文档 / PRD / 总结 → AI 工作流
  | "product_doc"          // 产品经理文档 — subset of ai_workflow
  | "file_processing"      // Markdown / Word / PDF / 文件格式
  | "runtime_tool"         // Python / Node / ffmpeg / 环境 / 检测
  | "ai_prompt"            // prompt / 提示词 / AI 对话
  | "data_table"           // CSV / Excel / 数据表格
  | "needs_clarification"; // ambiguous — unable to classify

// ── Classification result ────────────────────────────────────────────────────

export interface ClassificationResult {
  category: ClassificationCategory;
  /** Human-readable Chinese label for the category. */
  label: string;
  confidence: "high" | "medium" | "low";
}

// ── Category labels ──────────────────────────────────────────────────────────

export const CLASSIFICATION_LABELS: Record<ClassificationCategory, string> = {
  ai_workflow: "AI 工作流",
  product_doc: "产品经理文档",
  file_processing: "文件处理",
  runtime_tool: "Runtime 工具",
  ai_prompt: "AI 提示词",
  data_table: "数据/表格",
  needs_clarification: "需要澄清",
};

// ── Keyword mappings (deterministic, local-only) ─────────────────────────────

interface KeywordRule {
  category: ClassificationCategory;
  keywords: RegExp[];
}

const CLASSIFICATION_RULES: KeywordRule[] = [
  // ── AI Workflow (文档 / PRD / 总结) ────────────────────────────────
  {
    category: "ai_workflow",
    keywords: [
      /(?:总结|归纳|概括|提炼|摘要|outline|summary)/i,
      /(?:分析|解析|解读|洞察|insight)/i,
      /(?:纪要|会议|meeting|minutes)/i,
      /(?:报告|report)/i,
      /(?:PRD|产品需求|产品文档|需求文档)/i,
      /(?:工作流|workflow|pipeline)/i,
    ],
  },
  // ── Product Doc (subset: explicit PRD / 产品经理) ──────────────────
  {
    category: "product_doc",
    keywords: [
      /(?:产品经理|PM文档|产品文档|PRD)/i,
      /(?:需求文档|功能规格|产品设计)/i,
    ],
  },
  // ── File Processing (Markdown / Word / PDF / 文件格式) ────────────
  {
    category: "file_processing",
    keywords: [
      /(?:文件|文档|folder|目录)/i,
      /(?:PDF|pdf)/i,
      /(?:Markdown|markdown|md|.md)/i,
      /(?:Word|word|docx|doc)/i,
      /(?:批量|batch|bulk)/i,
      /(?:重命名|rename|改名)/i,
      /(?:转换|convert|转格式)/i,
      /(?:合并|merge|combine|拼接)/i,
      /(?:拆分|split|分割)/i,
      /(?:压缩|zip|tar|解压)/i,
      /(?:格式|format|格式化)/i,
    ],
  },
  // ── Runtime Tool (Python / Node / ffmpeg / 环境) ─────────────────
  {
    category: "runtime_tool",
    keywords: [
      /(?:Python|python)/i,
      /(?:Node|node|npm|yarn|pnpm)/i,
      /(?:ffmpeg|FFmpeg)/i,
      /(?:环境|environment|检测|check|诊断)/i,
      /(?:脚本|script|shell|bash)/i,
      /(?:安装|install|setup|部署)/i,
      /(?:依赖|dependency|deps)/i,
      /(?:启动|launch|run|执行)/i,
    ],
  },
  // ── AI Prompt (prompt / 提示词 / AI 对话) ─────────────────────────
  {
    category: "ai_prompt",
    keywords: [
      /(?:prompt|Prompt)/i,
      /(?:提示词|提示)/i,
      /(?:AI.*对话|对话|chat)/i,
      /(?:提示工程|prompt.*engineering)/i,
      /(?:模板|template)/i,
    ],
  },
  // ── Data / Table (CSV / Excel / 数据) ─────────────────────────────
  {
    category: "data_table",
    keywords: [
      /(?:CSV|csv)/i,
      /(?:Excel|excel|xlsx|xls)/i,
      /(?:表格|spreadsheet|数据表)/i,
      /(?:数据.*分析|数据分析)/i,
      /(?:统计|statistics|chart|图表)/i,
      /(?:数据库|database|DB)/i,
    ],
  },
];

// ── Main classifier ──────────────────────────────────────────────────────────

/**
 * Classify a user's natural language request into a deterministic category.
 *
 * Rules:
 * - First matched rule wins (priority order as defined above)
 * - If no rule matches, return "needs_clarification"
 * - If multiple rules match, the first wins (priority matters)
 *
 * @param input - The user's natural language request
 * @returns A ClassificationResult with category, label, and confidence
 */
export function classifyRequest(input: string): ClassificationResult {
  const trimmed = (input ?? "").trim();
  if (!trimmed) {
    return {
      category: "needs_clarification",
      label: CLASSIFICATION_LABELS.needs_clarification,
      confidence: "low",
    };
  }

  let matchCount = 0;
  let firstMatch: ClassificationCategory | null = null;

  for (const rule of CLASSIFICATION_RULES) {
    for (const pattern of rule.keywords) {
      if (pattern.test(trimmed)) {
        matchCount++;
        if (!firstMatch) firstMatch = rule.category;
        break; // Only count first match per rule group
      }
    }
  }

  if (!firstMatch) {
    return {
      category: "needs_clarification",
      label: CLASSIFICATION_LABELS.needs_clarification,
      confidence: "low",
    };
  }

  // Confidence: high if only one group matched, medium if multiple
  const confidence: "high" | "medium" = matchCount === 1 ? "high" : "medium";

  return {
    category: firstMatch,
    label: CLASSIFICATION_LABELS[firstMatch],
    confidence,
  };
}

/**
 * Get a clarification question for vague input.
 *
 * Provides one compact question with options.
 */
export function getClarificationQuestion(): string {
  return "你想让这个 Skill 主要处理什么？";
}

/**
 * Get clarification options for the user.
 */
export function getClarificationOptions(): string[] {
  return [
    "文件",
    "文档内容",
    "AI 提示词",
    "数据/表格",
    "Runtime 工具",
  ];
}