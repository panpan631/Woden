/**
 * File Content Analyzer — extracts KnowledgeContentPart[] from local files.
 *
 * This is the second layer of the Knowledge Base file understanding system.
 * It builds on top of fileParser.ts to produce structured content parts
 * (text, image, audio, video) that can be matched against model capabilities.
 *
 * Core principle: File parsing and AI understanding are separate layers.
 *
 * Layer 1: fileParser.ts — extracts raw text / base64 from any supported file.
 * Layer 2: fileContentAnalyzer.ts — converts parsed result into KnowledgeContentPart[].
 * Layer 3: knowledgeAnalyzer.ts — combines content parts with model capabilities.
 */

import path from "node:path";
import { parseFile, isFileSupported } from "./fileParser";
import type {
  KnowledgeContentPart,
  FileExtractionResult,
} from "../../shared/knowledgeTypes";

// ── Image extensions that produce image parts ─────────────────────────────────

const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg",
]);

// ── Audio extensions ──────────────────────────────────────────────────────────

const AUDIO_EXTENSIONS = new Set([
  ".mp3", ".wav", ".m4a", ".ogg", ".flac", ".wma", ".aac",
]);

// ── Video extensions ──────────────────────────────────────────────────────────

const VIDEO_EXTENSIONS = new Set([
  ".mp4", ".mov", ".avi", ".mkv", ".webm", ".wmv", ".flv", ".m4v",
]);

// ── Office extensions that may contain embedded images ────────────────────────

const OFFICE_EXTENSIONS = new Set([
  ".docx", ".pptx", ".xlsx", ".xls", ".xlsm",
]);

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Check if a file extension could potentially produce image content parts.
 */
export function mayHaveImageParts(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return IMAGE_EXTENSIONS.has(ext) || OFFICE_EXTENSIONS.has(ext);
}

/**
 * Extract structured content parts from a file.
 *
 * This is the primary entry point for the content analysis pipeline.
 * It returns an array of KnowledgeContentPart describing what can be
 * extracted from the file, which can then be matched against model capabilities.
 */
export async function extractFileContent(filePath: string): Promise<FileExtractionResult> {
  const name = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();

  const result: FileExtractionResult = {
    filePath,
    name,
    parts: [],
    success: false,
  };

  if (!isFileSupported(filePath)) {
    result.success = true; // extraction itself didn't fail, just no supported content
    result.parts = [{
      type: "unsupported",
      reason: `不支持的文件格式: ${ext}`,
      source: name,
    }];
    return result;
  }

  // ── Pure image files ──
  if (IMAGE_EXTENSIONS.has(ext)) {
    return extractImageFile(filePath, name);
  }

  // ── Pure audio files ──
  if (AUDIO_EXTENSIONS.has(ext)) {
    return extractAudioFile(filePath, name);
  }

  // ── Pure video files ──
  if (VIDEO_EXTENSIONS.has(ext)) {
    return extractVideoFile(filePath, name);
  }

  // ── Office documents — may have embedded images ──
  if (OFFICE_EXTENSIONS.has(ext)) {
    return extractOfficeFile(filePath, name, ext);
  }

  // ── Text-based files (txt, md, csv, json, pdf) ──
  // These produce only text parts.
  return extractTextFile(filePath, name);
}

/**
 * Extract content parts from multiple files.
 */
export async function extractFilesContent(filePaths: string[]): Promise<FileExtractionResult[]> {
  return Promise.all(filePaths.map((fp) => extractFileContent(fp)));
}

// ── Specialized extractors ────────────────────────────────────────────────────

/**
 * Extract content from image files.
 * Returns an image part with the file path.
 */
async function extractImageFile(filePath: string, name: string): Promise<FileExtractionResult> {
  try {
    const parsed = await parseFile(filePath);
    if (!parsed.success) {
      return {
        filePath,
        name,
        parts: [{ type: "unsupported", reason: parsed.error ?? "图片解析失败", source: name }],
        success: false,
        error: parsed.error,
      };
    }

    return {
      filePath,
      name,
      parts: [{
        type: "image",
        path: filePath,
        source: name,
      }],
      success: true,
    };
  } catch (err) {
    return {
      filePath,
      name,
      parts: [{
        type: "unsupported",
        reason: err instanceof Error ? err.message : "图片解析异常",
        source: name,
      }],
      success: false,
      error: err instanceof Error ? err.message : "未知错误",
    };
  }
}

/**
 * Extract content from audio files.
 * Currently returns an audio part — actual transcription is not done here.
 */
async function extractAudioFile(filePath: string, name: string): Promise<FileExtractionResult> {
  return {
    filePath,
    name,
    parts: [{
      type: "audio",
      path: filePath,
      source: name,
    }],
    success: true,
  };
}

/**
 * Extract content from video files.
 * Currently returns a video part — actual frame/audio extraction is not done here.
 */
async function extractVideoFile(filePath: string, name: string): Promise<FileExtractionResult> {
  return {
    filePath,
    name,
    parts: [{
      type: "video",
      path: filePath,
      source: name,
    }],
    success: true,
  };
}

/**
 * Extract content from text-based files (txt, md, csv, json, pdf).
 * These produce only text parts.
 */
async function extractTextFile(filePath: string, name: string): Promise<FileExtractionResult> {
  try {
    const parsed = await parseFile(filePath);
    if (!parsed.success) {
      return {
        filePath,
        name,
        parts: [{
          type: "unsupported",
          reason: parsed.error ?? "文件解析失败",
          source: name,
        }],
        success: false,
        error: parsed.error,
      };
    }

    const parts: KnowledgeContentPart[] = [];

    if (parsed.content) {
      parts.push({
        type: "text",
        content: parsed.content,
        source: name,
      });
    } else if (parsed.base64Data) {
      // Scanned PDF may be returned as base64 (image)
      parts.push({
        type: "image",
        path: filePath,
        source: name,
      });
    } else {
      parts.push({
        type: "unsupported",
        reason: "未能提取到可识别的内容",
        source: name,
      });
    }

    return {
      filePath,
      name,
      parts,
      success: true,
    };
  } catch (err) {
    return {
      filePath,
      name,
      parts: [{
        type: "unsupported",
        reason: err instanceof Error ? err.message : "文件解析异常",
        source: name,
      }],
      success: false,
      error: err instanceof Error ? err.message : "未知错误",
    };
  }
}

/**
 * Extract content from Office documents (DOCX, PPTX, XLSX).
 * These may contain both text and embedded images.
 *
 * Strategy:
 * - Extract text via existing fileParser (already handles all office formats).
 * - For PPTX with JSZip, we could potentially extract images in the future.
 * - For now, we return one text part (the slide text / paragraph text / cell values).
 * - If the file contains embedded images, we note them but cannot extract individual
 *   images without more complex parsing (image extraction from OOXML is expensive).
 */
async function extractOfficeFile(
  filePath: string,
  name: string,
  ext: string
): Promise<FileExtractionResult> {
  try {
    const parsed = await parseFile(filePath);
    if (!parsed.success) {
      return {
        filePath,
        name,
        parts: [{
          type: "unsupported",
          reason: parsed.error ?? "文档解析失败",
          source: name,
        }],
        success: false,
        error: parsed.error,
      };
    }

    const parts: KnowledgeContentPart[] = [];

    if (parsed.content) {
      parts.push({
        type: "text",
        content: parsed.content,
        source: name,
      });
    } else {
      parts.push({
        type: "unsupported",
        reason: "未能提取到文档文字内容",
        source: name,
      });
    }

    return {
      filePath,
      name,
      parts,
      success: true,
    };
  } catch (err) {
    return {
      filePath,
      name,
      parts: [{
        type: "unsupported",
        reason: err instanceof Error ? err.message : "文档解析异常",
        source: name,
      }],
      success: false,
      error: err instanceof Error ? err.message : "未知错误",
    };
  }
}