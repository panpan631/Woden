/**
 * Knowledge Base — Model capabilities and file content abstraction types.
 *
 * Core principle:
 *   File parsing and AI understanding are separate layers.
 *   Behavior depends on capability flags, NOT provider names.
 */

// ── Model Capability Abstraction ────────────────────────────────────────────

/**
 * Describes what a given AI model can understand.
 * Used to decide which content parts get sent to the model.
 */
export interface ModelCapability {
  text: boolean;
  vision: boolean;
  audio?: boolean;
  video?: boolean;
  fileUpload?: boolean;
}

/**
 * Known model capability presets.
 * Extend this map as new providers/models are added.
 * Never check provider names in analysis logic — only check capability flags.
 */
const MODEL_CAPABILITIES: Record<string, ModelCapability> = {
  // DeepSeek — text-only
  "deepseek-chat": { text: true, vision: false },
  "deepseek-coder": { text: true, vision: false },
  // GPT — text + vision
  "gpt-4o": { text: true, vision: true },
  "gpt-4o-mini": { text: true, vision: true },
  "gpt-4-turbo": { text: true, vision: true },
  "gpt-4-vision-preview": { text: true, vision: true },
  // GPT — legacy text-only
  "gpt-4": { text: true, vision: false },
  "gpt-3.5-turbo": { text: true, vision: false },
  // Claude
  "claude-3-opus": { text: true, vision: true },
  "claude-3-sonnet": { text: true, vision: true },
  "claude-3-haiku": { text: true, vision: true },
  "claude-3-5-sonnet": { text: true, vision: true },
  "claude-3-5-haiku": { text: true, vision: true },
  // Default fallback
  default: { text: true, vision: false },
};

/**
 * Resolve model capabilities by model id.
 * Falls back to `default` (text-only) for unknown models.
 */
export function resolveCapabilities(
  provider: string,
  model: string
): ModelCapability {
  const key = model || provider;
  return MODEL_CAPABILITIES[key] ?? MODEL_CAPABILITIES["default"]!;
}

// ── File Content Abstraction ────────────────────────────────────────────────

/**
 * Represents a single content part extracted from a file.
 * Each part has a type and the actual data (content or path).
 */
export type KnowledgeContentPart =
  | {
      type: "text";
      content: string;
      source?: string;
    }
  | {
      type: "image";
      path: string;
      source?: string;
    }
  | {
      type: "audio";
      path: string;
      source?: string;
    }
  | {
      type: "video";
      path: string;
      source?: string;
    }
  | {
      type: "unsupported";
      reason: string;
      source?: string;
    };

/**
 * Result of extracting content from a file.
 */
export interface FileExtractionResult {
  filePath: string;
  name: string;
  parts: KnowledgeContentPart[];
  success: boolean;
  error?: string;
}

// ── Analysis Result ─────────────────────────────────────────────────────────

/**
 * A content part that was skipped, with the reason why.
 */
export interface SkippedContentPart {
  part: KnowledgeContentPart;
  reason: string;
}

/**
 * Result of matching extracted content parts against model capabilities.
 */
export interface ContentAnalysisResult {
  /** All parts that the current model can process */
  supportedParts: KnowledgeContentPart[];
  /** All parts that were skipped due to model limitations */
  skippedParts: SkippedContentPart[];
  /** User-facing warning messages about skipped content */
  warnings: string[];
  /** Whether any content can be analyzed by the current model */
  canAnalyze: boolean;
}

/**
 * Alias for backwards compatibility with knowledgeAnalyzer imports.
 */
export type KnowledgeAnalysisResult = ContentAnalysisResult;

/**
 * Get a user-facing warning (in Chinese) for a skipped content part.
 * Returns undefined if the part type doesn't produce a warning.
 */
export function getSkippedWarning(part: KnowledgeContentPart): string | undefined {
  switch (part.type) {
    case "image":
      return "当前模型仅支持文本分析，已忽略图片内容。若需分析图片、截图、图表或扫描文档，请切换支持视觉理解的模型。";
    case "audio":
      return "当前模型不支持音频分析。若需分析音频，请切换支持对应能力的模型。";
    case "video":
      return "当前模型不支持视频分析。若需分析视频，请切换支持对应能力的模型。";
    case "unsupported":
      return part.reason;
    default:
      return undefined;
  }
}

// ── Output Helpers ──────────────────────────────────────────────────────────

/**
 * Format extraction summary lines for display.
 * Produces Chinese user-facing text.
 */
export function formatExtractionSummary(
  parts: KnowledgeContentPart[],
  capabilities: ModelCapability
): string[] {
  const lines: string[] = [];
  const textCount = parts.filter((p) => p.type === "text").length;
  const imageCount = parts.filter((p) => p.type === "image").length;
  const audioCount = parts.filter((p) => p.type === "audio").length;
  const videoCount = parts.filter((p) => p.type === "video").length;
  const unsupportedCount = parts.filter((p) => p.type === "unsupported").length;

  if (textCount > 0) {
    lines.push(`* 文本内容`);
  }
  if (imageCount > 0) {
    const suffix = capabilities.vision ? "" : "（当前模型不支持图片理解）";
    lines.push(`* ${imageCount} 张图片${suffix}`);
  }
  if (audioCount > 0) {
    const suffix = capabilities.audio ? "" : "（当前模型不支持音频分析）";
    lines.push(`* ${audioCount} 个音频${suffix}`);
  }
  if (videoCount > 0) {
    const suffix = capabilities.video ? "" : "（当前模型不支持视频分析）";
    lines.push(`* ${videoCount} 个视频${suffix}`);
  }
  if (unsupportedCount > 0) {
    lines.push(`* ${unsupportedCount} 个不支持的内容`);
  }

  return lines;
}