/**
 * Classification Rules v0
 *
 * Deterministic local mapping for SkillDraft category classification.
 *
 * Rules:
 * - 文档 / PRD / 总结 → AI 工作流 or 产品经理文档
 * - Markdown / Word / PDF / 文件格式 → 文件处理
 * - Python / Node / ffmpeg / 环境 / 检测 → Runtime 工具
 * - prompt / 提示词 / AI 对话 → AI 工作流
 * - unclear → needs_clarification
 *
 * This is a pure mapping module:
 * - No UI
 * - No IPC
 * - No database
 * - No execution
 * - No side effects
 *
 * Ownership: renderer/components/new-skill/
 */

export type V0Category =
  | "ai_workflow"
  | "document_processing"
  | "file_handling"
  | "runtime_tool"
  | "data_table"
  | "unclear";

// ── Deterministic keyword → category mapping ────────────────────────────────

/**
 * Classify a natural language input into a V0Category using keyword matching.
 *
 * The mapping is purely deterministic and local — no AI calls, no side effects.
 */
export function classifyCategoryV0(input: string): V0Category {
  const lower = input.toLowerCase().trim();

  // ── AI workflow keywords ───────────────────────────────────────────
  const aiWorkflowKeywords = [
    /\b(prd|prompt|提示词|ai.*对话|ai.*工作流|agent|workflow|总结.*AI)\b/,
    /\b(AI.*总结|自动.*生成.*报告|智能.*分析)\b/,
    /\b(meeting.*summary|会议.*总结|销售.*总结|文档.*总结)\b/,
    /\b(chatgpt|gpt|claude|llm|大模型|对话)\b/,
  ];

  // ── Document processing keywords ───────────────────────────────────
  const documentProcessingKeywords = [
    /\b(文档|document|report|报告|prd|产品需求|需求文档)\b/,
    /\b(总结|summary|分析.*报告|周报|月报)\b/,
    /\b(合同|contract|协议|agreement)\b/,
  ];

  // ── File handling keywords ─────────────────────────────────────────
  const fileHandlingKeywords = [
    /\b(markdown|md|word|docx|doc|pdf|文件格式)\b/,
    /\b(转换|convert|导出|export|导入|import)\b/,
    /\b(文件|file|folder|目录|directory)\b/,
  ];

  // ── Runtime tool keywords ──────────────────────────────────────────
  const runtimeToolKeywords = [
    /\b(python|node|nodejs|ffmpeg|环境|检测|install|安装)\b/,
    /\b(runtime|脚本|script|shell|command|命令|terminal)\b/,
    /\b(编译|build|打包|package|部署|deploy)\b/,
  ];

  // ── Data / Table keywords ──────────────────────────────────────────
  const dataTableKeywords = [
    /\b(数据|data|表格|table|csv|excel|xlsx|spreadsheet)\b/,
    /\b(数据库|database|sql|查询|query)\b/,
    /\b(分析|analysis|统计|statistics|chart|图表)\b/,
  ];

  // ── Apply classification rules in priority order ───────────────────
  // Priority: runtime_tool > ai_workflow > document_processing > file_handling > data_table

  // Runtime tool has highest priority (safety-sensitive)
  for (const re of runtimeToolKeywords) {
    if (re.test(lower)) return "runtime_tool";
  }

  // AI workflow
  for (const re of aiWorkflowKeywords) {
    if (re.test(lower)) return "ai_workflow";
  }

  // Document processing
  for (const re of documentProcessingKeywords) {
    if (re.test(lower)) return "document_processing";
  }

  // File handling
  for (const re of fileHandlingKeywords) {
    if (re.test(lower)) return "file_handling";
  }

  // Data / Table
  for (const re of dataTableKeywords) {
    if (re.test(lower)) return "data_table";
  }

  // Default: unclear
  return "unclear";
}

/**
 * Get a human-readable label for a V0Category.
 */
export function getCategoryLabelV0(category: V0Category): string {
  const labels: Record<V0Category, string> = {
    ai_workflow: "AI 工作流",
    document_processing: "文档处理",
    file_handling: "文件处理",
    runtime_tool: "Runtime 工具",
    data_table: "数据/表格",
    unclear: "未分类",
  };
  return labels[category];
}