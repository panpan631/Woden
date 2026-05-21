/**
 * messageBlocks.ts — renderer-local block parser for completed assistant messages.
 *
 * Derives MessageBlock[] from a raw markdown string at render time.
 * No React, Electron, main, or database imports.
 * Original message content remains the single source of truth.
 */

export type BlockType =
  | "heading"
  | "paragraph"
  | "code"
  | "list"
  | "blockquote"
  | "other";

export interface MessageBlock {
  /** Stable render-time id: `block-{index}` */
  id: string;
  type: BlockType;
  /** Raw markdown content for this block */
  content: string;
  /** Language identifier for fenced code blocks, empty otherwise */
  language?: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const HEADING_RE = /^(#{1,6})\s+(.+)/;
const UNORDERED_LIST_ITEM_RE = /^[\-\*\+]\s+/;
const ORDERED_LIST_ITEM_RE = /^\d+\.\s+/;
const BLOCKQUOTE_RE = /^>\s?/;
const FENCED_CODE_START_RE = /^```(\w*)/;

function detectBlockType(line: string): BlockType {
  if (HEADING_RE.test(line)) return "heading";
  if (BLOCKQUOTE_RE.test(line)) return "blockquote";
  if (UNORDERED_LIST_ITEM_RE.test(line)) return "list";
  if (ORDERED_LIST_ITEM_RE.test(line)) return "list";
  if (line.trim().length === 0) return "paragraph"; // blank line → paragraph boundary handled by split
  return "paragraph";
}

function isListContinuation(line: string): boolean {
  // Indented continuation lines or empty lines inside a list block
  if (line.trim().length === 0) return false; // let split handle blanks
  if (UNORDERED_LIST_ITEM_RE.test(line)) return true;
  if (ORDERED_LIST_ITEM_RE.test(line)) return true;
  // Lines starting with whitespace that are not headings, blockquotes, or code fences
  if (/^\s{2,}/.test(line) && !HEADING_RE.test(line) && !BLOCKQUOTE_RE.test(line) && !FENCED_CODE_START_RE.test(line))
    return true;
  return false;
}

// ── Parser ───────────────────────────────────────────────────────────────────

/**
 * Parse a completed assistant message markdown string into logical blocks.
 *
 * Strategy:
 * 1. Split by fenced code block boundaries first, preserving code content.
 * 2. Split non-code segments by blank lines.
 * 3. Detect block type for each segment.
 * 4. Merge consecutive list items into a single list block.
 *
 * Returns an empty array for empty/whitespace input.
 */
export function parseMessageBlocks(content: string): MessageBlock[] {
  if (!content || !content.trim()) return [];

  // Phase 1: Extract fenced code blocks
  const segments: { type: "code" | "text"; content: string; language?: string }[] = [];
  const lines = content.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const codeMatch = FENCED_CODE_START_RE.exec(line.trim());

    if (codeMatch) {
      // Start of a fenced code block
      const language = codeMatch[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().match(/^```\s*$/)) {
        codeLines.push(lines[i]);
        i++;
      }
      // Skip closing fence
      i++;
      const codeContent = codeLines.join("\n");
      if (codeContent.trim()) {
        segments.push({ type: "code", content: codeContent, language });
      }
    } else {
      // Collect non-code text lines until next fence
      const textLines: string[] = [];
      while (i < lines.length && !lines[i].trim().match(/^```/)) {
        textLines.push(lines[i]);
        i++;
      }
      segments.push({ type: "text", content: textLines.join("\n") });
    }
  }

  // Phase 2: Split text segments by blank lines and detect types
  const blocks: MessageBlock[] = [];

  for (const segment of segments) {
    if (segment.type === "code") {
      blocks.push({
        id: "",
        type: "code",
        content: segment.content,
        language: segment.language,
      });
      continue;
    }

    // Split text segment by double newlines (blank line separators)
    const paragraphs = segment.content.split(/\n\s*\n/);

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) continue;

      const paraLines = para.split("\n");
      const firstLine = paraLines[0];

      // Detect heading
      const headingMatch = HEADING_RE.exec(firstLine.trim());
      if (headingMatch && headingMatch[2]) {
        blocks.push({
          id: "",
          type: "heading",
          content: trimmed,
        });
        continue;
      }

      // Detect blockquote — all non-empty lines should be blockquotes
      const allBlockquote = paraLines.every(
        (l) => l.trim().length === 0 || BLOCKQUOTE_RE.test(l.trim())
      );
      if (allBlockquote && paraLines.some((l) => BLOCKQUOTE_RE.test(l.trim()))) {
        blocks.push({
          id: "",
          type: "blockquote",
          content: trimmed,
        });
        continue;
      }

      // Detect list — lines starting with list markers or indented continuations
      const hasListMarker = paraLines.some(
        (l) => UNORDERED_LIST_ITEM_RE.test(l.trim()) || ORDERED_LIST_ITEM_RE.test(l.trim())
      );
      if (hasListMarker) {
        const existingList = blocks.length > 0 && blocks[blocks.length - 1].type === "list"
          ? blocks[blocks.length - 1]
          : null;

        if (existingList) {
          // Merge into previous list block
          existingList.content += "\n" + trimmed;
        } else {
          blocks.push({
            id: "",
            type: "list",
            content: trimmed,
          });
        }
        continue;
      }

      // Default: paragraph (includes tables, horizontal rules, inline code, etc.)
      blocks.push({
        id: "",
        type: "paragraph",
        content: trimmed,
      });
    }
  }

  // Phase 3: Merge consecutive same-type blocks where appropriate
  const merged: MessageBlock[] = [];
  for (const block of blocks) {
    const last = merged.length > 0 ? merged[merged.length - 1] : null;
    if (
      last &&
      last.type === block.type &&
      block.type === "list" // only merge lists
    ) {
      last.content += "\n" + block.content;
    } else {
      merged.push(block);
    }
  }

  // Phase 4: Assign stable ids
  return merged.map((block, idx) => ({
    ...block,
    id: `block-${idx}`,
  }));
}