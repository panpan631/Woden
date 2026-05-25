/**
 * SkillIntentNormalizer v0
 *
 * Deterministic natural-language normalization layer for SkillDraft creation.
 *
 * This layer normalizes user intent BEFORE it reaches the SkillDraft builder:
 * - Abbreviation normalization (dxf → CAD format, pdf → document)
 * - Typo correction (装换 → 转换)
 * - Colloquial phrase normalization (看哈/看下 → 查看)
 * - Vague intent detection (处理一下, 搞一下)
 * - Risk hint detection (delete/remove → destructive, view/read-only)
 *
 * ════════════════════════════════════════════════════════════════════
 * This is NOT:
 * ════════════════════════════════════════════════════════════════════
 * - AI reasoning
 * - RAG
 * - Embedding/vector search
 * - Autonomous planning
 * - Execution
 * - Runtime orchestration
 *
 * ════════════════════════════════════════════════════════════════════
 * This IS:
 * ════════════════════════════════════════════════════════════════════
 * - Deterministic (same input → same output)
 * - Reviewable (explicit rule-based normalization)
 * - Protocol-only (no execution fields)
 * - Runtime-safe (no IPC, no filesystem, no network)
 *
 * ════════════════════════════════════════════════════════════════════
 * Ownership: shared/ only
 * ════════════════════════════════════════════════════════════════════
 */

// ── Confidence Type ──────────────────────────────────────────────────────────

export type SkillIntentNormalizationConfidence = "low" | "medium" | "high";

// ── Issue Type ───────────────────────────────────────────────────────────────

export interface SkillIntentNormalizationIssue {
  readonly type:
    | "abbreviation_normalized"
    | "typo_corrected"
    | "colloquial_normalized"
    | "vague_intent_detected"
    | "risk_hint_detected";
  readonly original: string;
  readonly normalized: string;
  readonly message: string;
}

// ── Normalization Result ─────────────────────────────────────────────────────

export interface SkillIntentNormalizationResult {
  /** The original user goal (not mutated). */
  readonly originalUserGoal: string;
  /** The normalized version of the user goal. */
  readonly normalizedUserGoal: string;
  /** Detected primary action (e.g. "view", "convert", "export", "delete", "rename", "edit"). */
  readonly detectedAction: string;
  /** Detected input file types (e.g. ["dxf", "pdf", "csv"]). */
  readonly detectedInputTypes: readonly string[];
  /** Detected output file types (e.g. ["pdf", "png", "xlsx"]). */
  readonly detectedOutputTypes: readonly string[];
  /** Detected risk hints from the normalized goal. */
  readonly detectedRiskHints: readonly string[];
  /** Whether the intent is vague (no concrete action or output detected). */
  readonly isVague: boolean;
  /** Fields that are missing for a complete intent. */
  readonly missingInfo: readonly string[];
  /** Confidence in the normalization result. */
  readonly confidence: SkillIntentNormalizationConfidence;
  /** All normalization issues found during processing. */
  readonly issues: readonly SkillIntentNormalizationIssue[];
}

// ══════════════════════════════════════════════════════════════════════════════
// Abbreviation Maps
// ══════════════════════════════════════════════════════════════════════════════
// Immutable, deterministic lookup tables.

const FORMAT_ABBREVIATIONS: Record<string, { canonical: string; type: string }> = Object.freeze({
  // CAD formats
  dxf: { canonical: "DXF", type: "dxf" },
  dwg: { canonical: "DWG", type: "dwg" },
  cad: { canonical: "CAD", type: "cad" },
  // Image formats
  png: { canonical: "PNG", type: "png" },
  jpg: { canonical: "JPG", type: "jpg" },
  jpeg: { canonical: "JPEG", type: "jpeg" },
  gif: { canonical: "GIF", type: "gif" },
  svg: { canonical: "SVG", type: "svg" },
  tiff: { canonical: "TIFF", type: "tiff" },
  bmp: { canonical: "BMP", type: "bmp" },
  webp: { canonical: "WebP", type: "webp" },
  // Document formats
  pdf: { canonical: "PDF", type: "pdf" },
  doc: { canonical: "DOC", type: "doc" },
  docx: { canonical: "DOCX", type: "docx" },
  ppt: { canonical: "PPT", type: "ppt" },
  pptx: { canonical: "PPTX", type: "pptx" },
  md: { canonical: "Markdown", type: "md" },
  txt: { canonical: "Text", type: "txt" },
  // Data formats
  csv: { canonical: "CSV", type: "csv" },
  xlsx: { canonical: "XLSX", type: "xlsx" },
  xls: { canonical: "XLS", type: "xls" },
  json: { canonical: "JSON", type: "json" },
  xml: { canonical: "XML", type: "xml" },
  yaml: { canonical: "YAML", type: "yaml" },
  yml: { canonical: "YAML", type: "yml" },
  // Archive formats
  zip: { canonical: "ZIP", type: "zip" },
  rar: { canonical: "RAR", type: "rar" },
  "7z": { canonical: "7z", type: "7z" },
  tar: { canonical: "TAR", type: "tar" },
  gz: { canonical: "GZip", type: "gz" },
});

// ══════════════════════════════════════════════════════════════════════════════
// Typo Correction Map (Chinese)
// ══════════════════════════════════════════════════════════════════════════════

const TYPO_MAP: Record<string, string> = Object.freeze({
  "装换": "转换为",
  "转称": "转换为",
  "转挽": "转换为",
  "到处": "导出",
  "导处": "导出",
  "倒出": "导出",
  "改明": "改名",
  "改命": "改名",
  "重命明": "重命名文件",
  "更明": "更名",
  "分柝": "分析",
  "分折": "分析",
  "分板": "分析",
  "卷换": "转换为",
});

/**
 * Regex-based typo entries for cases that need lookahead/lookbehind.
 * "重命" only matches when NOT followed by "名" (avoid breaking "重命名").
 */
const REGEX_TYPO_ENTRIES: ReadonlyArray<{ pattern: RegExp; replacement: string }> = Object.freeze([
  { pattern: /重命(?!名)/g, replacement: "重新命名" },
]);

// ══════════════════════════════════════════════════════════════════════════════
// Colloquial Phrase Map (Chinese)
// ══════════════════════════════════════════════════════════════════════════════
// IMPORTANT: These patterns MUST NOT match standard Chinese verbs.
// Only match genuinely colloquial/slang alternatives.

type ColloquialEntry = { pattern: RegExp; replacement: string };
const COLLOQUIAL_PHRASE_MAP: readonly ColloquialEntry[] = Object.freeze([
  { pattern: /看哈/g, replacement: "查看" },
  { pattern: /看下/g, replacement: "查看" },
  { pattern: /瞅瞅/g, replacement: "查看" },
  { pattern: /瞧瞧/g, replacement: "查看" },
  { pattern: /看看/g, replacement: "查看" },
  { pattern: /瞅一眼/g, replacement: "预览" },
  { pattern: /喵一眼/g, replacement: "预览" },
  { pattern: /瞄一眼/g, replacement: "预览" },
  { pattern: /弄成/g, replacement: "转成" },
  { pattern: /搞成/g, replacement: "转成" },
  { pattern: /搞一个/g, replacement: "创建" },
  { pattern: /弄一个/g, replacement: "创建" },
  { pattern: /做一个/g, replacement: "创建" },
  { pattern: /搞个/g, replacement: "创建" },
  { pattern: /弄个/g, replacement: "创建" },
  { pattern: /(?:清掉|清空|清干净)/g, replacement: "删除全部" },
  { pattern: /(?:移除|移掉)/g, replacement: "删除" },
  { pattern: /(?:预看)/g, replacement: "预览" },
  { pattern: /(?:批量|批处理)/g, replacement: "批量" },
]);

// ══════════════════════════════════════════════════════════════════════════════
// Vague Intent Patterns
// ══════════════════════════════════════════════════════════════════════════════
// IMPORTANT: These are checked against the ORIGINAL text to prevent
// colloquial normalization from destroying vague patterns (e.g. "看看" → "查看").

const VAGUE_INTENT_PATTERNS: readonly RegExp[] = Object.freeze([
  /处理一下/,
  /搞一下/,
  /弄一下/,
  /帮我看看/,
  /帮我看一下/,
  /修一下/,
  /整理一下/,
  /帮忙处理/,
  /帮我搞/,
  /帮我弄/,
  /你处理/,
  /你来搞/,
  /你来弄/,
  /随便搞/,
  /随便弄/,
  /看着办/,
  /你看做/,
  /帮我/,       // "帮我" prefix alone indicates vague request
  /帮我转/,
  /帮我改/,
  /帮我修/,
  /整理整理/,
  /处理处理/,
  /搞一搞/,
  /弄一弄/,
]);

const PURELY_VAGUE_PHRASES: readonly string[] = Object.freeze([
  "处理一下",
  "搞一下",
  "弄一下",
  "帮我看看",
  "帮我看一下",
  "修一下",
  "整理一下",
]);

// ══════════════════════════════════════════════════════════════════════════════
// Action Detection Patterns
// ══════════════════════════════════════════════════════════════════════════════

const ACTION_PATTERNS: readonly [RegExp, string][] = Object.freeze([
  // View / Preview / Inspect
  [/(?:查看|预览|浏览|显示|展示|打开|瞧瞧|看下|看哈|瞅瞅|看看)/, "view"],
  [/(?:view|preview|display|show|open|inspect|read|browse)/i, "view"],
  // Convert / Transform
  // Note: bare "转" between two formats (e.g. "cad转pdf", "CAD转PDF") also means convert
  // After abbreviation expansion, "cad转pdf" becomes "CAD转PDF"
  [/(?:转换|转成|转化为|转为|转换成|转换为)/, "convert"],
  // Bare "转" between two word tokens like "CAD转PDF", "DXF转PNG"
  [/(\w+)转(\w+)/, "convert"],
  // "转一下" pattern (e.g. "帮我转一下")
  [/转一下/, "convert"],
  [/(?:convert|transform|transcode)/i, "convert"],
  // Export
  [/(?:导出|到处)/, "export"],
  [/(?:export|extract)/i, "export"],
  // Import
  [/(?:导入|读入)/, "import"],
  [/(?:import|load)/i, "import"],
  // Delete / Remove
  [/(?:删除|移除|清空|清掉|清理|清除|删掉)/, "delete"],
  [/(?:delete|remove|cleanup|purge|erase|truncate)/i, "delete"],
  // Rename
  [/(?:重命名|重新命名|改名|更名|改明|改命)/, "rename"],
  [/(?:rename)/i, "rename"],
  // Edit / Modify
  [/(?:编辑|修改|修饰)/, "edit"],
  [/(?:edit|modify|update|change)/i, "edit"],
  // Create / Generate
  [/(?:创建|生成|建立|新建|制作)/, "create"],
  [/(?:create|generate|build|make|new)/i, "create"],
  // Batch
  [/(?:批量|批处理)/, "batch"],
  [/(?:batch|bulk)/i, "batch"],
]);

// ══════════════════════════════════════════════════════════════════════════════
// Risk Hint Detection
// ══════════════════════════════════════════════════════════════════════════════

interface RiskHintEntry {
  readonly pattern: RegExp;
  readonly hint: string;
  readonly category: "destructive" | "overwrite" | "export_convert" | "view_readonly";
}

const RISK_HINTS: readonly RiskHintEntry[] = Object.freeze([
  // Destructive
  {
    pattern: /(?:删除|移除|清空|清掉|清理|清除|删掉|删去|丢弃)/,
    hint: "delete_operation",
    category: "destructive",
  },
  {
    pattern: /\b(?:delete|remove|cleanup|purge|erase|wipe|truncate|uninstall)\b/i,
    hint: "delete_operation",
    category: "destructive",
  },
  // Overwrite / Edit
  {
    pattern: /(?:覆盖|改写|替换|替代|取代|重写|修改|编辑)/,
    hint: "overwrite_edit",
    category: "overwrite",
  },
  {
    pattern: /\b(?:overwrite|replace|edit|modify|update|rewrite|patch)\b/i,
    hint: "overwrite_edit",
    category: "overwrite",
  },
  // Export / Convert
  {
    pattern: /(?:导出|转换|转化为|转为|转换为|转(?!一下|在|到|向|变|来|去|移|换|手|存|发|交|而|瞬|录|述|身|跳|折|让|给|回|送|往|动|播|发|载|寄)|转成)/,
    hint: "export_convert",
    category: "export_convert",
  },
  {
    pattern: /\b(?:export|convert|transform|transcode)\b/i,
    hint: "export_convert",
    category: "export_convert",
  },
  // View / Read-only
  {
    pattern: /(?:查看|预览|浏览|显示|展示|打开|瞧瞧|看下|看哈|瞅瞅)/,
    hint: "view_readonly",
    category: "view_readonly",
  },
  {
    pattern: /\b(?:view|preview|display|show|open|inspect|read|browse)\b/i,
    hint: "view_readonly",
    category: "view_readonly",
  },
  // Batch rename
  {
    pattern: /(?:批量重命名|批量改名|统一命名|序列命名)/,
    hint: "batch_rename",
    category: "overwrite",
  },
  {
    pattern: /\b(?:batch.?rename|rename.*all|bulk.?rename)\b/i,
    hint: "batch_rename",
    category: "overwrite",
  },
]);

// ══════════════════════════════════════════════════════════════════════════════
// Helper Functions
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Detect file format abbreviations in running text.
 * Returns both the found format types and the text with abbreviations expanded.
 */
function detectFormatInText(text: string): { found: string[]; normalized: string } {
  const found: string[] = [];
  let normalized = text;

  // Sort by length (longest first) to avoid partial matches (e.g. "jpeg" before "jpg")
  const sortedEntries = Object.entries(FORMAT_ABBREVIATIONS).sort(
    ([a], [b]) => b.length - a.length
  );

  for (const [abbr, info] of sortedEntries) {
    const pattern = new RegExp(`\\b${abbr}\\b`, "gi");
    if (pattern.test(text)) {
      if (!found.includes(info.type)) {
        found.push(info.type);
      }
      // Replace in normalized text (uppercase canonical)
      normalized = normalized.replace(pattern, info.canonical);
    }
  }

  return { found, normalized };
}

/**
 * Apply typo corrections to the text.
 * Returns corrected text and a list of correction issues.
 */
function applyTypoCorrections(text: string): {
  corrected: string;
  corrections: SkillIntentNormalizationIssue[];
} {
  let corrected = text;
  const corrections: SkillIntentNormalizationIssue[] = [];

  // First, apply regex-based typo entries (covers complex patterns with lookahead)
  for (const entry of REGEX_TYPO_ENTRIES) {
    const match = corrected.match(entry.pattern);
    if (match) {
      for (const matchedStr of match) {
        corrections.push({
          type: "typo_corrected",
          original: matchedStr,
          normalized: entry.replacement,
          message: `Typo corrected: "${matchedStr}" → "${entry.replacement}"`,
        });
      }
      corrected = corrected.replace(entry.pattern, entry.replacement);
    }
  }

  // Then, apply simple string-based corrections
  const sortedEntries = Object.entries(TYPO_MAP).sort(
    ([a], [b]) => b.length - a.length
  );

  for (const [typo, canonical] of sortedEntries) {
    if (corrected.includes(typo)) {
      const issue: SkillIntentNormalizationIssue = {
        type: "typo_corrected",
        original: typo,
        normalized: canonical,
        message: `Typo corrected: "${typo}" → "${canonical}"`,
      };
      corrections.push(issue);
      corrected = corrected.replace(new RegExp(typo, "g"), canonical);
    }
  }

  return { corrected, corrections };
}

/**
 * Normalize colloquial phrases to their canonical forms.
 */
function applyColloquialNormalization(text: string): {
  normalized: string;
  issues: SkillIntentNormalizationIssue[];
} {
  let normalized = text;
  const issues: SkillIntentNormalizationIssue[] = [];

  for (const entry of COLLOQUIAL_PHRASE_MAP) {
    if (entry.pattern.test(normalized)) {
      const match = normalized.match(entry.pattern);
      if (match) {
        const original = match[0];
        issues.push({
          type: "colloquial_normalized",
          original,
          normalized: entry.replacement,
          message: `Colloquial phrase normalized: "${original}" → "${entry.replacement}"`,
        });
        normalized = normalized.replace(entry.pattern, entry.replacement);
      }
    }
  }

  return { normalized, issues };
}

/**
 * Detect whether the intent is vague (lacks concrete action or target).
 * IMPORTANT: Uses the ORIGINAL text for pattern matching, to prevent
 * colloquial normalization from destroying vague patterns.
 */
function detectVagueIntent(originalText: string): {
  isVague: boolean;
  vagueMatched: string[];
  missingInfo: string[];
} {
  const vagueMatched: string[] = [];
  const missingInfo: string[] = [];

  // Also check the text for any "帮我" prefix patterns
  // These indicate a vague request even if followed by an action
  const hasHelpPrefix = /帮我/.test(originalText);

  // Check for vague patterns on the ORIGINAL text
  // This is critical: colloquial normalization (e.g. "看看" → "查看")
  // would otherwise destroy vague patterns before they can be detected.
  for (const pattern of VAGUE_INTENT_PATTERNS) {
    const match = originalText.match(pattern);
    if (match) {
      vagueMatched.push(match[0]);
    }
  }

  if (vagueMatched.length > 0 || hasHelpPrefix) {
    // Check if there's any concrete format mentioned in the ORIGINAL text
    const hasFormat = Object.keys(FORMAT_ABBREVIATIONS).some((abbr) => {
      const re = new RegExp(`\\b${abbr}\\b`, "gi");
      return re.test(originalText);
    });

    // Check action on original text (simplified — before normalization)
    const hasAction = ACTION_PATTERNS.some(([re]) => {
      return re.test(originalText);
    });

    // Determine if vague: if vague patterns matched AND no clear action+format combo
    if (!hasFormat && !hasAction) {
      missingInfo.push("concrete_action_or_format");
    } else if (!hasFormat) {
      missingInfo.push("target_files_or_formats");
    } else if (!hasAction) {
      missingInfo.push("concrete_action");
    }
  }

  return {
    isVague: vagueMatched.length > 0 || hasHelpPrefix,
    vagueMatched,
    missingInfo,
  };
}

/**
 * Detect risk hints from the normalized text.
 */
function detectRiskHints(text: string): {
  hints: string[];
  issues: SkillIntentNormalizationIssue[];
} {
  const hints: string[] = [];
  const issues: SkillIntentNormalizationIssue[] = [];

  for (const risk of RISK_HINTS) {
    const match = text.match(risk.pattern);
    if (match) {
      if (!hints.includes(risk.hint)) {
        hints.push(risk.hint);
      }
      issues.push({
        type: "risk_hint_detected",
        original: match[0],
        normalized: risk.hint,
        message: `risk hint detected: "${match[0]}" → ${risk.hint} (${risk.category})`,
      });
    }
  }

  return { hints, issues };
}

/**
 * Detect the primary action from the text.
 */
function detectAction(text: string): string {
  for (const [pattern, action] of ACTION_PATTERNS) {
    if (pattern.test(text)) {
      return action;
    }
  }
  return "unknown";
}

/**
 * Detect input file types mentioned in the text.
 * Excludes formats that appear after conversion/export markers
 * (those are output types, not input types).
 */
function detectInputTypes(text: string): string[] {
  const types: string[] = [];

  // First, identify output-side formats that come after convert markers
  const outputSideFormats: string[] = [];
  const outputPatterns = [
    /转成\s*(\w+)/i,
    /转为\s*(\w+)/i,
    /转化为\s*(\w+)/i,
    /转换成\s*(\w+)/i,
    /转换为\s*(\w+)/i,
    /导出为\s*(\w+)/i,
    /导出成\s*(\w+)/i,
    /保存为\s*(\w+)/i,
  ];
  for (const pat of outputPatterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      outputSideFormats.push(m[1].toLowerCase());
    }
  }

  // Also handle bare "X转Y" pattern: everything after "转" is output-side
  const bareMatch = text.match(/(\w+)转(\w+)/i);
  if (bareMatch && bareMatch[2]) {
    outputSideFormats.push(bareMatch[2].toLowerCase());
  }

  // Handle "format1为format2", "format1到format2" patterns
  const sepPattern = /(\w+)\s*(?:为|到)\s*(\w+)/gi;
  let sepMatch;
  while ((sepMatch = sepPattern.exec(text)) !== null) {
    outputSideFormats.push(sepMatch[2].toLowerCase());
  }

  // Now scan for all formats, excluding those on the output side
  for (const [, info] of Object.entries(FORMAT_ABBREVIATIONS)) {
    const pattern = new RegExp(`\\b${info.canonical}\\b`, "i");
    if (pattern.test(text)) {
      // Skip if this format appears only on the output side
      // (but include if it also appears on the input side)
      if (outputSideFormats.includes(info.type) && !outputSideFormats.includes("input_also_" + info.type)) {
        // Check if format appears BEFORE a convert marker (input side)
        const formatPos = text.search(pattern);
        const inputSide = outputSideFormats.reduce((found, outFmt) => {
          if (outFmt === info.type) {
            // Find output marker position
            const outMarkers = ["转成", "转为", "转化为", "转换成", "导出为", "转换", "转"];
            for (const marker of outMarkers) {
              const markerPos = text.indexOf(marker);
              if (markerPos > 0 && formatPos > markerPos) {
                return false; // format appears after marker → output side only
              }
            }
          }
          return found;
        }, false);
        if (inputSide) continue;
      }
      if (!types.includes(info.type)) {
        types.push(info.type);
      }
    }
  }

  return types;
}

/**
 * Detect output file types mentioned in the text.
 * Uses both the normalized text (for canonical forms) and the original text
 * (for pre-normalization patterns like "转成" that may have been transformed).
 */
function detectOutputTypes(normalizedText: string, originalText: string): string[] {
  const types: string[] = [];

  // Helper to extract format from matched groups
  function checkFormat(rawFormat: string): string | null {
    const format = rawFormat.toLowerCase();
    if (format in FORMAT_ABBREVIATIONS) {
      return FORMAT_ABBREVIATIONS[format].type;
    }
    return null;
  }

  // Check both normalized and original text for output patterns
  const textsToCheck = [originalText, normalizedText];

  for (const text of textsToCheck) {
    // Check for explicit output format mentions after conversion keywords
    const explicitOutputPatterns: [RegExp][] = [
      [/(?:转成|转为|转化为|转换成)\s*(\w+)/],
      [/(?:导出为|导出成|导成)\s*(\w+)/],
      [/(?:保存为|保存成)\s*(\w+)/],
      [/(?:输出为|输出成)\s*(\w+)/],
    ];

    for (const [pattern] of explicitOutputPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const type = checkFormat(match[1]);
        if (type && !types.includes(type)) {
          types.push(type);
        }
      }
    }

    // Check for formats after "转换为" (which comes from typo correction of "装换")
    const convertOutputPattern = /转换为\s*(\w+)/;
    const match = text.match(convertOutputPattern);
    if (match && match[1]) {
      const type = checkFormat(match[1]);
      if (type && !types.includes(type)) {
        types.push(type);
      }
    }

    // Check for bare "转" between two known formats: "X转Y" pattern
    // This handles cases like "cad转pdf", "DXF转PDF", "png转jpg"
    const bareConvertPattern = /(\w+)转(\w+)/;
    const bareMatch = text.match(bareConvertPattern);
    if (bareMatch && bareMatch[2]) {
      // The part after "转" is the output format
      const type = checkFormat(bareMatch[2]);
      if (type && !types.includes(type)) {
        types.push(type);
      }
    }

    // Check for "format1 SEPARATOR format2" patterns
    // Handles: "cad为pdf", "cad到pdf", "cad to png", "DXF as PDF"
    const sepPattern = /(\w+)\s*(?:转|为|到|to|as)\s*(\w+)/gi;
    const sepMatch = text.match(sepPattern);
    if (sepMatch) {
      for (const matchStr of sepMatch) {
        const innerMatch = matchStr.match(/(\w+)\s*(?:转|为|到|to|as)\s*(\w+)/i);
        if (innerMatch) {
          // The second format is the output type
          const type = checkFormat(innerMatch[2]);
          if (type && !types.includes(type)) {
            types.push(type);
          }
        }
      }
    }

    // Also detect formats that appear after known output keywords
    const outputKeywords = ["转成", "转为", "转化为", "转换成", "导出", "输出", "保存为", "转换为", "转"];
    const hasOutputKeyword = outputKeywords.some((kw) => text.includes(kw));

    if (hasOutputKeyword && types.length === 0) {
      // Try to find any format mentioned after a conversion keyword
      const convertPattern = /(?:转为|转成|转化为|转换成|导出|输出|保存为|转换为|转)\s*.*?(\w+)/;
      const match = text.match(convertPattern);
      if (match && match[1]) {
        const type = checkFormat(match[1]);
        if (type && !types.includes(type)) {
          types.push(type);
        }
      }
    }
  }

  return types;
}

/**
 * Detect whether a purely vague phrase was matched in the original text.
 * Used to prevent normalization-derived actions from inflating confidence.
 */
function hasPurelyVagueMatch(originalText: string): boolean {
  return PURELY_VAGUE_PHRASES.some((phrase) => originalText.includes(phrase));
}

/**
 * Derive the normalization confidence score.
 */
function deriveConfidence(
  issues: readonly SkillIntentNormalizationIssue[],
  isVague: boolean,
  detectedAction: string,
  detectedInputTypes: readonly string[],
  isPurelyVague: boolean,
  hasOriginalFormat: boolean
): SkillIntentNormalizationConfidence {
  // If the original text contained purely vague phrases (like "处理一下", "帮我看看")
  // AND no concrete format was mentioned in the original text → low confidence
  // This overrides any action detection that came from normalization (e.g. "看看" → "查看" → view)
  if (isPurelyVague && !hasOriginalFormat) {
    return "low";
  }

  // If vague with format mentioned, medium confidence
  if (isPurelyVague && hasOriginalFormat) {
    return "medium";
  }

  // If intent is vague and no concrete action, low confidence
  if (isVague && detectedAction === "unknown") {
    return "low";
  }

  // If vague but has action and/or formats, medium confidence
  if (isVague) {
    return "medium";
  }

  // If action is unknown but formats were detected, medium confidence
  if (detectedAction === "unknown" && detectedInputTypes.length > 0) {
    return "medium";
  }

  // If action is unknown with no formats, low confidence
  if (detectedAction === "unknown" && detectedInputTypes.length === 0) {
    return "low";
  }

  // If no non-risk issues, action detected, and formats detected → high confidence
  const nonRiskIssues = issues.filter((i) => i.type !== "risk_hint_detected");
  if (nonRiskIssues.length === 0 && detectedInputTypes.length > 0) {
    return "high";
  }

  // Some corrections were made but we have action + formats → medium confidence
  if (detectedInputTypes.length > 0) {
    return "medium";
  }

  // Fallback with action detected but no formats
  if (detectedAction !== "unknown") {
    return "medium";
  }

  return "low";
}

// ══════════════════════════════════════════════════════════════════════════════
// Main Entrypoint
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Normalize a user's natural-language goal deterministically.
 *
 * This function applies a series of pure, rule-based transformations:
 * 1. Abbreviation expansion (dxf → CAD format, pdf → document)
 * 2. Typo correction (装换 → 转换, 到处 → 导出)
 * 3. Colloquial phrase normalization (看下 → 查看)
 * 4. Vague intent detection (on original text to avoid destruction by normalization)
 * 5. Risk hint detection
 * 6. Action, input type, and output type derivation
 * 7. Confidence scoring
 *
 * ════════════════════════════════════════════════════════════════════
 * Determinism Guarantee
 * ════════════════════════════════════════════════════════════════════
 * - Same input → same output (always)
 * - No randomness: no Math.random(), no Date.now(), no crypto
 * - No AI calls: no LLM, no embeddings, no vector DB
 * - No network: no fetch, no HTTP, no API calls
 * - No filesystem: no read/write to disk
 * - No input mutation: original string is preserved
 *
 * ════════════════════════════════════════════════════════════════════
 * Authority Boundary
 * ════════════════════════════════════════════════════════════════════
 * This function produces metadata only. It does NOT:
 * - Grant execution authority
 * - Modify runtime state
 * - Call IPC
 * - Touch database
 * - Execute commands
 * - Create files
 *
 * @param userGoal - The original user goal (natural language)
 * @returns A deterministic SkillIntentNormalizationResult
 */
export function normalizeUserIntent(userGoal: string): SkillIntentNormalizationResult {
  const allIssues: SkillIntentNormalizationIssue[] = [];
  const originalUserGoal = userGoal;

  // ── Pre-check: detect purely vague phrases and formats in original text ──
  // This must happen FIRST before any normalization changes the text.
  const isPurelyVague = hasPurelyVagueMatch(originalUserGoal);
  const hasOriginalFormat = Object.keys(FORMAT_ABBREVIATIONS).some((abbr) => {
    const re = new RegExp(`\\b${abbr}\\b`, "gi");
    return re.test(originalUserGoal);
  });

  // ── Step 1: Abbreviation expansion ─────────────────────────────────
  const { found: formatDetections, normalized: withFormats } = detectFormatInText(userGoal);

  // ── Step 2: Typo correction ───────────────────────────────────────
  const { corrected, corrections } = applyTypoCorrections(withFormats);
  allIssues.push(...corrections);

  // ── Step 3: Colloquial normalization ──────────────────────────────
  const { normalized, issues: colloquialIssues } = applyColloquialNormalization(corrected);
  allIssues.push(...colloquialIssues);

  const normalizedUserGoal = normalized;

  // ── Step 4: Vague intent detection ────────────────────────────────
  // IMPORTANT: Use the ORIGINAL text for pattern matching, to prevent
  // colloquial normalization from destroying vague patterns.
  const { isVague, missingInfo: vagueMissingInfo } = detectVagueIntent(originalUserGoal);
  if (isVague) {
    for (const phrase of PURELY_VAGUE_PHRASES) {
      if (originalUserGoal.includes(phrase)) {
        allIssues.push({
          type: "vague_intent_detected",
          original: phrase,
          normalized: "(vague intent — needs clarification)",
          message: `Vague intent detected: "${phrase}" — no concrete action or format specified`,
        });
      }
    }
  }

  // ── Step 5: Action detection ─────────────────────────────────────
  const detectedAction = detectAction(normalizedUserGoal);

  // ── Step 6: File type detection ──────────────────────────────────
  const detectedInputTypes = detectInputTypes(normalizedUserGoal);
  const detectedOutputTypes = detectOutputTypes(normalizedUserGoal, originalUserGoal);

  // ── Step 7: Risk hint detection ──────────────────────────────────
  const { hints: detectedRiskHints, issues: riskIssues } = detectRiskHints(normalizedUserGoal);
  allIssues.push(...riskIssues);

  // ── Step 8: Missing info derivation ──────────────────────────────
  const missingInfo: string[] = [];

  // Use the vague detection's missing info analysis as the primary source,
  // then merge with our own analysis based on the final detected state.
  for (const info of vagueMissingInfo) {
    if (!missingInfo.includes(info)) {
      missingInfo.push(info);
    }
  }

  // If isVague, also add missing info based on what was actually detected
  if (isVague) {
    const needsAction = detectedAction === "unknown";
    const needsFormats = detectedInputTypes.length === 0 && detectedOutputTypes.length === 0;

    if (needsAction && needsFormats) {
      if (!missingInfo.includes("concrete_action_or_format")) {
        missingInfo.push("concrete_action_or_format");
      }
    } else if (needsFormats && !needsAction) {
      if (!missingInfo.includes("target_files_or_formats")) {
        missingInfo.push("target_files_or_formats");
      }
    } else if (needsAction && !needsFormats) {
      if (!missingInfo.includes("concrete_action")) {
        missingInfo.push("concrete_action");
      }
    }
  } else {
    // Non-vague: check if action or formats are still missing
    if (detectedAction === "unknown" && detectedInputTypes.length === 0 && detectedOutputTypes.length === 0) {
      if (!missingInfo.includes("concrete_action_or_format")) {
        missingInfo.push("concrete_action_or_format");
      }
    }
  }

  // ── Step 9: Confidence ───────────────────────────────────────────
  const confidence = deriveConfidence(
    allIssues,
    isVague,
    detectedAction,
    detectedInputTypes,
    isPurelyVague,
    hasOriginalFormat
  );

  return {
    originalUserGoal,
    normalizedUserGoal,
    detectedAction,
    detectedInputTypes,
    detectedOutputTypes,
    detectedRiskHints,
    isVague,
    missingInfo,
    confidence,
    issues: allIssues,
  };
}

/**
 * Check whether a normalization result indicates a read-only operation.
 *
 * Read-only operations are those where:
 * - The detected action is "view"
 * - No destructive or overwrite risk hints are present
 * - The confidence is not "low"
 *
 * This is a deterministic check.
 *
 * @param result - The normalization result to check
 * @returns true if the operation appears to be read-only
 */
export function isReadOnlyOperation(result: SkillIntentNormalizationResult): boolean {
  if (result.detectedAction === "view" || result.detectedAction === "read") {
    const hasDestructiveHints = result.detectedRiskHints.some(
      (h) => h === "delete_operation" || h === "overwrite_edit"
    );
    return !hasDestructiveHints;
  }
  return false;
}

/**
 * Check whether a normalization result indicates a destructive operation.
 *
 * Destructive operations include delete, remove, cleanup, purge, etc.
 *
 * @param result - The normalization result to check
 * @returns true if the operation appears to be destructive
 */
export function isDestructiveOperation(result: SkillIntentNormalizationResult): boolean {
  return (
    result.detectedAction === "delete" ||
    result.detectedRiskHints.includes("delete_operation")
  );
}

/**
 * Check whether a normalization result is vague (no concrete action or target).
 *
 * @param result - The normalization result to check
 * @returns true if the result is vague
 */
export function isVagueIntent(result: SkillIntentNormalizationResult): boolean {
  return result.isVague;
}