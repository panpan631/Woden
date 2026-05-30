/**
 * Knowledge Analyzer — analysis layer for Knowledge Base file understanding.
 *
 * This is the third layer of the Knowledge Base file understanding system.
 * It combines extracted content parts with model capabilities to produce
 * the best possible analysis result.
 *
 * Core principle: Behavior depends on capability flags, not provider names.
 *
 * Layer 1: fileParser.ts — extracts raw text / base64 from any supported file.
 * Layer 2: fileContentAnalyzer.ts — converts parsed result into KnowledgeContentPart[].
 * Layer 3: knowledgeAnalyzer.ts — combines content parts with model capabilities.
 */

import type {
  KnowledgeContentPart,
  KnowledgeAnalysisResult,
  ModelCapability,
  FileExtractionResult,
} from "../../shared/knowledgeTypes";
import { getSkippedWarning } from "../../shared/knowledgeTypes";

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Analyze extracted content parts against model capabilities.
 *
 * This determines:
 * - Which parts can be sent to the model.
 * - Which parts must be skipped (with user-facing warnings).
 * - Whether any meaningful analysis is possible.
 *
 * @param extractionResult - The extracted content parts from a file
 * @param capabilities - The current model's capabilities
 * @returns Analysis result with supported/skipped parts and warnings
 */
export function analyzeContent(
  extractionResult: FileExtractionResult,
  capabilities: ModelCapability
): KnowledgeAnalysisResult {
  const supportedParts: KnowledgeContentPart[] = [];
  const skippedParts: { part: KnowledgeContentPart; reason: string }[] = [];
  const warnings: string[] = [];

  for (const part of extractionResult.parts) {
    const decision = evaluatePart(part, capabilities);

    if (decision.supported) {
      supportedParts.push(part);
    } else {
      skippedParts.push({ part, reason: decision.reason });
      const warning = getSkippedWarning(part);
      if (warning && !warnings.includes(warning)) {
        warnings.push(warning);
      }
    }
  }

  // Can we analyze anything?
  const canAnalyze = supportedParts.length > 0;

  return {
    supportedParts,
    skippedParts,
    warnings,
    canAnalyze,
  };
}

/**
 * Analyze multiple extraction results against model capabilities.
 * Convenience wrapper for batch operations.
 */
export function analyzeContents(
  extractionResults: FileExtractionResult[],
  capabilities: ModelCapability
): KnowledgeAnalysisResult[] {
  return extractionResults.map((result) => analyzeContent(result, capabilities));
}


/**
 * Get the best text representation of an analysis result to send to the model.
 * Only includes supported parts, combined into a single string.
 */
export function buildPromptFromAnalysis(analysis: KnowledgeAnalysisResult): string {
  const parts: string[] = [];

  for (const part of analysis.supportedParts) {
    switch (part.type) {
      case "text":
        parts.push(part.content);
        break;
      case "image":
        parts.push(`[图片: ${part.source ?? part.path}]`);
        break;
      case "audio":
        parts.push(`[音频: ${part.source ?? part.path}]`);
        break;
      case "video":
        parts.push(`[视频: ${part.source ?? part.path}]`);
        break;
      default:
        break;
    }
  }

  return parts.join("\n\n");
}

// ── Internal helpers ──────────────────────────────────────────────────────────

interface PartDecision {
  supported: boolean;
  reason: string;
}

function evaluatePart(
  part: KnowledgeContentPart,
  capabilities: ModelCapability
): PartDecision {
  switch (part.type) {
    case "text":
      if (capabilities.text) {
        return { supported: true, reason: "" };
      }
      return { supported: false, reason: "当前模型不支持文本分析" };

    case "image":
      if (capabilities.vision) {
        return { supported: true, reason: "" };
      }
      return { supported: false, reason: "当前模型不支持图片理解" };

    case "audio":
      if (capabilities.audio) {
        return { supported: true, reason: "" };
      }
      return { supported: false, reason: "当前模型不支持音频分析" };

    case "video":
      if (capabilities.video) {
        return { supported: true, reason: "" };
      }
      return { supported: false, reason: "当前模型不支持视频分析" };

    case "unsupported":
      return { supported: false, reason: part.reason };

    default:
      return { supported: false, reason: "未知内容类型" };
  }
}