/**
 * shared/markdownToWordTypes.ts — Pure type definitions for the Markdown to Word skill.
 *
 * These types are shared between:
 * - main/services/markdownToWordExecutor.ts (implementation)
 * - shared/types.ts (WorkspaceApi surface)
 * - renderer (via WorkspaceApi)
 * - preload (bridge)
 *
 * Pure:
 * - No Node APIs
 * - No filesystem
 * - No Electron
 * - No React
 *
 * Safe to import from renderer, preload, main, and shared.
 */

export interface MarkdownToWordRequest {
  /** Absolute path to the input .md file */
  inputFilePath: string;
  /** Desired output filename (e.g. "output.docx") — placed in outputFolder or next to input */
  outputFileName?: string;
  /** Optional absolute path to the output folder. Defaults to input file's directory. */
  outputFolder?: string;
}

export interface MarkdownToWordImageStat {
  /** Image file path from the markdown reference */
  path: string;
  /** Whether the image was successfully embedded */
  embedded: boolean;
  /** If not embedded, the reason */
  skipReason?: string;
  /** User-facing display name (basename for local, filename for URL) */
  displayName?: string;
  /** User-facing message shown in warning cards (no long absolute paths) */
  userFacingMessage?: string;
}

export interface MarkdownToWordResult {
  /** Whether the operation succeeded */
  success: boolean;
  /** Absolute path of the input file that was read */
  inputFile: string;
  /** Absolute path of the output .docx file created, or null if failed */
  outputFile: string | null;
  /** Whether real .docx output was produced (docx package available) */
  isRealDocx: boolean;
  /** Whether a fallback (plain text) was used instead of real .docx */
  isFallback: boolean;
  /** Reason if a fallback was used */
  fallbackReason?: string;
  /** Reason if execution was blocked */
  blockedReason?: string;
  /** Human-readable summary (multi-line) */
  summary: string;
  /** Non-fatal warnings or notes */
  warnings: string[];
  /** Image embedding statistics */
  imageStats?: MarkdownToWordImageStat[];
}