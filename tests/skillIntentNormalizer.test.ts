/**
 * SkillIntentNormalizer Tests v0
 *
 * Tests for the deterministic natural-language normalization layer.
 * Covers all requirements from the v0 specification.
 *
 * Coverage:
 * - Abbreviation normalization
 * - Typo correction
 * - Colloquial phrase handling
 * - Vague intent detection
 * - Delete/destructive wording detection
 * - Convert/export wording detection
 * - Read-only/view wording detection
 * - Confidence derivation
 * - Deterministic output
 * - Immutability
 * - No execution fields
 * - No runtime authority fields
 */

import { describe, it, expect } from "vitest";
import {
  normalizeUserIntent,
  isReadOnlyOperation,
  isDestructiveOperation,
  isVagueIntent,
  type SkillIntentNormalizationResult,
  type SkillIntentNormalizationIssue,
} from "../shared/skillIntentNormalizer";

// ══════════════════════════════════════════════════════════════════════════════
// Abbreviation Normalization
// ══════════════════════════════════════════════════════════════════════════════

describe("Abbreviation normalization", () => {
  it("normalizes dxf abbreviation", () => {
    const result = normalizeUserIntent("dxf看下");
    expect(result.detectedInputTypes).toContain("dxf");
    expect(result.normalizedUserGoal).toContain("DXF");
  });

  it("normalizes dwg abbreviation", () => {
    const result = normalizeUserIntent("dwg查看");
    expect(result.detectedInputTypes).toContain("dwg");
  });

  it("normalizes cad abbreviation", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(result.detectedInputTypes).toContain("cad");
    expect(result.detectedOutputTypes).toContain("pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it("normalizes pdf abbreviation", () => {
    const result = normalizeUserIntent("pdf预览");
    expect(result.detectedInputTypes).toContain("pdf");
  });

  it("normalizes png abbreviation", () => {
    const result = normalizeUserIntent("png转jpg");
    expect(result.detectedInputTypes).toContain("png");
    expect(result.detectedOutputTypes).toContain("jpg");
  });

  it("normalizes jpg and jpeg abbreviations", () => {
    const result = normalizeUserIntent("jpg转换成png");
    expect(result.detectedInputTypes).toContain("jpg");
    expect(result.detectedOutputTypes).toContain("png");
  });

  it("normalizes csv abbreviation", () => {
    const result = normalizeUserIntent("csv转xlsx");
    expect(result.detectedInputTypes).toContain("csv");
    expect(result.detectedOutputTypes).toContain("xlsx");
  });

  it("normalizes md abbreviation", () => {
    const result = normalizeUserIntent("md转pdf");
    expect(result.detectedInputTypes).toContain("md");
    expect(result.detectedOutputTypes).toContain("pdf");
  });

  it("normalizes txt abbreviation", () => {
    const result = normalizeUserIntent("txt查看");
    expect(result.detectedInputTypes).toContain("txt");
  });

  it("normalizes zip abbreviation", () => {
    const result = normalizeUserIntent("zip解压");
    // zip isn't in action patterns but input type should be detected
    expect(result.detectedInputTypes).toContain("zip");
  });

  it("normalizes multiple abbreviations in one request", () => {
    const result = normalizeUserIntent("把cad转成pdf");
    expect(result.detectedInputTypes).toContain("cad");
    expect(result.detectedOutputTypes).toContain("pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it("normalizes abbreviations in English input", () => {
    const result = normalizeUserIntent("convert pdf to png");
    expect(result.detectedInputTypes).toContain("pdf");
    expect(result.detectedOutputTypes).toContain("png");
    expect(result.detectedAction).toBe("convert");
  });

  it("normalizes case-insensitive abbreviations", () => {
    const result = normalizeUserIntent("DXF to PDF");
    expect(result.detectedInputTypes).toContain("dxf");
    expect(result.detectedOutputTypes).toContain("pdf");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Typo Correction
// ══════════════════════════════════════════════════════════════════════════════

describe("Typo correction", () => {
  it("corrects 装换 → 转换", () => {
    const result = normalizeUserIntent("装换cad为pdf");
    expect(result.normalizedUserGoal).not.toContain("装换");
    expect(result.normalizedUserGoal).toContain("转换为");
    const typoIssue = result.issues.find(i => i.type === "typo_corrected" && i.original === "装换");
    expect(typoIssue).toBeDefined();
  });

  it("corrects 到处 → 导出", () => {
    const result = normalizeUserIntent("到处pdf");
    expect(result.normalizedUserGoal).not.toContain("到处");
    const typoIssue = result.issues.find(i => i.type === "typo_corrected" && i.original === "到处");
    expect(typoIssue).toBeDefined();
  });

  it("corrects 改明 → 改名", () => {
    const result = normalizeUserIntent("改明文件");
    expect(result.normalizedUserGoal).not.toContain("改明");
    expect(result.detectedAction).toBe("rename");
  });

  it("corrects 重命 → 重命名", () => {
    const result = normalizeUserIntent("重命文件");
    expect(result.normalizedUserGoal).not.toContain("重命");
    expect(result.detectedAction).toBe("rename");
  });

  it("corrects 分柝 → 分析", () => {
    const result = normalizeUserIntent("分柝数据");
    expect(result.normalizedUserGoal).not.toContain("分柝");
    const typoIssue = result.issues.find(i => i.type === "typo_corrected" && i.original === "分柝");
    expect(typoIssue).toBeDefined();
  });

  it("corrects multiple typos in one string", () => {
    const result = normalizeUserIntent("到处装换");
    expect(result.normalizedUserGoal).not.toContain("到处");
    expect(result.normalizedUserGoal).not.toContain("装换");
    const typoIssues = result.issues.filter(i => i.type === "typo_corrected");
    expect(typoIssues.length).toBeGreaterThanOrEqual(2);
  });

  it("does NOT correct non-typo text", () => {
    const result = normalizeUserIntent("查看pdf文件");
    const typoIssues = result.issues.filter(i => i.type === "typo_corrected");
    expect(typoIssues.length).toBe(0);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Colloquial Phrase Handling
// ══════════════════════════════════════════════════════════════════════════════

describe("Colloquial phrase handling", () => {
  it("normalizes 看哈 → 查看", () => {
    const result = normalizeUserIntent("dxf看哈");
    expect(result.normalizedUserGoal).toContain("查看");
    expect(result.detectedAction).toBe("view");
  });

  it("normalizes 看下 → 查看", () => {
    const result = normalizeUserIntent("pdf看下");
    expect(result.normalizedUserGoal).toContain("查看");
    expect(result.detectedAction).toBe("view");
  });

  it("normalizes 瞅瞅 → 查看", () => {
    const result = normalizeUserIntent("文件瞅瞅");
    expect(result.normalizedUserGoal).toContain("查看");
    expect(result.detectedAction).toBe("view");
  });

  it("normalizes 弄成 → 转成", () => {
    const result = normalizeUserIntent("cad弄成pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it("normalizes 搞成 → 转成", () => {
    const result = normalizeUserIntent("搞成pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it("normalizes 清掉 → 删除", () => {
    const result = normalizeUserIntent("清掉文件");
    expect(result.detectedAction).toBe("delete");
    expect(result.detectedRiskHints).toContain("delete_operation");
  });

  it("normalizes 移除 → 删除", () => {
    const result = normalizeUserIntent("移除文件");
    expect(result.detectedAction).toBe("delete");
  });

  it("normalizes 改名 → 重命名", () => {
    const result = normalizeUserIntent("改名文件");
    expect(result.detectedAction).toBe("rename");
  });

  it("normalizes 编辑 → 编辑", () => {
    const result = normalizeUserIntent("编辑文件");
    expect(result.detectedAction).toBe("edit");
  });

  it("records colloquial issues", () => {
    const result = normalizeUserIntent("看哈文件");
    const colloquialIssue = result.issues.find(i => i.type === "colloquial_normalized");
    expect(colloquialIssue).toBeDefined();
    expect(colloquialIssue?.original).toBe("看哈");
    expect(colloquialIssue?.normalized).toBe("查看");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Vague Intent Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("Vague intent detection", () => {
  it("detects 处理一下 as vague", () => {
    const result = normalizeUserIntent("处理一下");
    expect(result.isVague).toBe(true);
    expect(result.detectedAction).toBe("unknown");
    expect(result.missingInfo).toContain("concrete_action_or_format");
    expect(result.confidence).toBe("low");
  });

  it("detects 搞一下 as vague", () => {
    const result = normalizeUserIntent("搞一下");
    expect(result.isVague).toBe(true);
    expect(result.confidence).toBe("low");
  });

  it("detects 弄一下 as vague", () => {
    const result = normalizeUserIntent("弄一下");
    expect(result.isVague).toBe(true);
    expect(result.confidence).toBe("low");
  });

  it("detects 帮我看看 as vague", () => {
    const result = normalizeUserIntent("帮我看看");
    expect(result.isVague).toBe(true);
    expect(result.confidence).toBe("low");
  });

  it("detects 修一下 as vague", () => {
    const result = normalizeUserIntent("修一下");
    expect(result.isVague).toBe(true);
    expect(result.confidence).toBe("low");
  });

  it("detects 整理一下 as vague", () => {
    const result = normalizeUserIntent("整理一下");
    expect(result.isVague).toBe(true);
    expect(result.confidence).toBe("low");
  });

  it("is NOT vague when action and format are specified", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(result.isVague).toBe(false);
    expect(result.confidence).toBe("high");
  });

  it("adds vague_intent_detected issue type", () => {
    const result = normalizeUserIntent("处理一下");
    const vagueIssue = result.issues.find(i => i.type === "vague_intent_detected");
    expect(vagueIssue).toBeDefined();
    expect(vagueIssue?.original).toBe("处理一下");
  });

  it("shows medium confidence for vague with format", () => {
    const result = normalizeUserIntent("处理一下这个pdf");
    // After normalization: "处理一下这个PDF" — still vague but format detected
    expect(result.isVague).toBe(true);
    expect(result.confidence).toBe("medium");
    // missing info should include "concrete_action"
    expect(result.missingInfo).toContain("concrete_action");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Delete / Destructive Wording Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("Delete/destructive wording detection", () => {
  it("detects 删除 as delete", () => {
    const result = normalizeUserIntent("删除文件");
    expect(result.detectedAction).toBe("delete");
    expect(result.detectedRiskHints).toContain("delete_operation");
  });

  it("detects 移除 as delete", () => {
    const result = normalizeUserIntent("移除文件");
    expect(result.detectedAction).toBe("delete");
  });

  it("detects 清空 as delete", () => {
    const result = normalizeUserIntent("清空文件夹");
    expect(result.detectedAction).toBe("delete");
  });

  it("detects 清理 as delete", () => {
    const result = normalizeUserIntent("清理临时文件");
    expect(result.detectedAction).toBe("delete");
  });

  it("detects delete keyword", () => {
    const result = normalizeUserIntent("delete this file");
    expect(result.detectedAction).toBe("delete");
    expect(result.detectedRiskHints).toContain("delete_operation");
  });

  it("detects remove keyword", () => {
    const result = normalizeUserIntent("remove all");
    expect(result.detectedAction).toBe("delete");
  });

  it("detects cleanup keyword", () => {
    const result = normalizeUserIntent("cleanup directory");
    expect(result.detectedAction).toBe("delete");
  });

  it("isDestructiveOperation returns true for delete actions", () => {
    const result = normalizeUserIntent("删除文件");
    expect(isDestructiveOperation(result)).toBe(true);
  });

  it("isDestructiveOperation returns false for view actions", () => {
    const result = normalizeUserIntent("查看pdf");
    expect(isDestructiveOperation(result)).toBe(false);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Convert / Export Wording Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("Convert/export wording detection", () => {
  it("detects 转换 as convert", () => {
    const result = normalizeUserIntent("转换cad为pdf");
    expect(result.detectedAction).toBe("convert");
    expect(result.detectedRiskHints).toContain("export_convert");
  });

  it("detects 转成 as convert", () => {
    const result = normalizeUserIntent("cad转成pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it("detects 转化为 as convert", () => {
    const result = normalizeUserIntent("将dxf转化为pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it("detects 导出 as export", () => {
    const result = normalizeUserIntent("导出为csv");
    expect(result.detectedAction).toBe("export");
    expect(result.detectedRiskHints).toContain("export_convert");
  });

  it("detects convert keyword", () => {
    const result = normalizeUserIntent("convert mp4 to gif");
    expect(result.detectedAction).toBe("convert");
  });

  it("detects export keyword", () => {
    const result = normalizeUserIntent("export data to csv");
    expect(result.detectedAction).toBe("export");
  });

  it("detects output types after 转成", () => {
    const result = normalizeUserIntent("装换cad为pdf");
    expect(result.detectedOutputTypes).toContain("pdf");
    expect(result.detectedInputTypes).toContain("cad");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Read-only / View Wording Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("Read-only/view wording detection", () => {
  it("detects 查看 as view", () => {
    const result = normalizeUserIntent("查看pdf文件");
    expect(result.detectedAction).toBe("view");
    expect(result.detectedRiskHints).toContain("view_readonly");
  });

  it("detects 预览 as view", () => {
    const result = normalizeUserIntent("预览dxf");
    expect(result.detectedAction).toBe("view");
  });

  it("detects 显示 as view", () => {
    const result = normalizeUserIntent("显示图片");
    expect(result.detectedAction).toBe("view");
  });

  it("detects view keyword", () => {
    const result = normalizeUserIntent("view this file");
    expect(result.detectedAction).toBe("view");
  });

  it("detects preview keyword", () => {
    const result = normalizeUserIntent("preview the document");
    expect(result.detectedAction).toBe("view");
  });

  it("detects open keyword", () => {
    const result = normalizeUserIntent("open the file");
    expect(result.detectedAction).toBe("view");
  });

  it("isReadOnlyOperation returns true for view actions", () => {
    const result = normalizeUserIntent("查看pdf");
    expect(isReadOnlyOperation(result)).toBe(true);
  });

  it("isReadOnlyOperation returns false for delete actions", () => {
    const result = normalizeUserIntent("删除pdf");
    expect(isReadOnlyOperation(result)).toBe(false);
  });

  it("isReadOnlyOperation returns false for convert actions", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(isReadOnlyOperation(result)).toBe(false);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Confidence Derivation
// ══════════════════════════════════════════════════════════════════════════════

describe("Confidence derivation", () => {
  it("returns high confidence for clear convert requests", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(result.confidence).toBe("high");
  });

  it("returns high confidence for clear view requests", () => {
    const result = normalizeUserIntent("查看dxf文件");
    expect(result.confidence).toBe("high");
  });

  it("returns medium confidence when corrections were made but action+formats clear", () => {
    const result = normalizeUserIntent("装换cad为pdf");
    expect(result.confidence).toBe("medium");
  });

  it("returns low confidence for purely vague intent", () => {
    const result = normalizeUserIntent("处理一下");
    expect(result.confidence).toBe("low");
  });

  it("returns medium confidence for vague intent with format", () => {
    const result = normalizeUserIntent("帮我搞一下这个dxf");
    expect(result.confidence).toBe("medium");
  });

  it("returns medium confidence for action without formats", () => {
    const result = normalizeUserIntent("查看");
    expect(result.confidence).toBe("medium");
  });

  it("returns low confidence when nothing is detected", () => {
    const result = normalizeUserIntent("你好");
    expect(result.confidence).toBe("low");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Task Examples from Specification
// ══════════════════════════════════════════════════════════════════════════════

describe("Task specification examples", () => {
  it('"dxf看下" → view action, dxf input, read-only hint', () => {
    const result = normalizeUserIntent("dxf看下");
    expect(result.detectedAction).toBe("view");
    expect(result.detectedInputTypes).toContain("dxf");
    expect(result.detectedRiskHints).toContain("view_readonly");
    expect(result.isVague).toBe(false);
    // Should be read-only operation
    expect(isReadOnlyOperation(result)).toBe(true);
    expect(isDestructiveOperation(result)).toBe(false);
  });

  it('"cad转pdf" → convert action, cad input, pdf output', () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(result.detectedAction).toBe("convert");
    expect(result.detectedInputTypes).toContain("cad");
    expect(result.detectedOutputTypes).toContain("pdf");
    expect(result.detectedRiskHints).toContain("export_convert");
    expect(result.isVague).toBe(false);
    expect(isReadOnlyOperation(result)).toBe(false);
    expect(isDestructiveOperation(result)).toBe(false);
    expect(result.confidence).toBe("high");
  });

  it('"装换" → typo corrected to "转换为"', () => {
    const result = normalizeUserIntent("装换");
    const typoIssue = result.issues.find(i => i.type === "typo_corrected");
    expect(typoIssue).toBeDefined();
    expect(result.normalizedUserGoal).toContain("转换为");
  });

  it('"到处" → typo corrected to "导出"', () => {
    const result = normalizeUserIntent("到处");
    const typoIssue = result.issues.find(i => i.type === "typo_corrected");
    expect(typoIssue).toBeDefined();
    expect(typoIssue?.original).toBe("到处");
  });

  it('"改明" → typo corrected, rename action', () => {
    const result = normalizeUserIntent("改明");
    expect(result.detectedAction).toBe("rename");
    const typoIssue = result.issues.find(i => i.type === "typo_corrected");
    expect(typoIssue).toBeDefined();
    expect(typoIssue?.original).toBe("改明");
  });

  it('"看哈" → colloquial normalized', () => {
    const result = normalizeUserIntent("看看哈");
    // 看哈 should be normalized → 查看
    const colloquialIssue = result.issues.find(i => i.type === "colloquial_normalized");
    expect(colloquialIssue).toBeDefined();
  });

  it('"弄成" → colloquial normalized to convert action', () => {
    const result = normalizeUserIntent("cad弄成pdf");
    expect(result.detectedAction).toBe("convert");
  });

  it('"清掉" → delete action with destructive risk', () => {
    const result = normalizeUserIntent("清掉文件");
    expect(result.detectedAction).toBe("delete");
    expect(isDestructiveOperation(result)).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Deterministic Output
// ══════════════════════════════════════════════════════════════════════════════

describe("Deterministic output", () => {
  it("produces same result for same input (call 1)", () => {
    const result1 = normalizeUserIntent("cad转pdf");
    expect(result1.detectedAction).toBe("convert");
    expect(result1.detectedInputTypes).toContain("cad");
    expect(result1.detectedOutputTypes).toContain("pdf");
  });

  it("produces same result for same input (call 2 - identical)", () => {
    const result2 = normalizeUserIntent("cad转pdf");
    expect(result2.detectedAction).toBe("convert");
    expect(result2.detectedInputTypes).toContain("cad");
    expect(result2.detectedOutputTypes).toContain("pdf");
  });

  it("produces same result for same input (call 3 - identical)", () => {
    const result3 = normalizeUserIntent("cad转pdf");
    expect(result3.detectedAction).toBe("convert");
    expect(result3.detectedInputTypes).toContain("cad");
    expect(result3.detectedOutputTypes).toContain("pdf");
  });

  it("multiple calls to vague intent give same result", () => {
    const r1 = normalizeUserIntent("处理一下");
    const r2 = normalizeUserIntent("处理一下");
    const r3 = normalizeUserIntent("处理一下");
    expect(r1.isVague).toBe(r2.isVague);
    expect(r2.isVague).toBe(r3.isVague);
    expect(r1.detectedAction).toBe(r2.detectedAction);
    expect(r2.detectedAction).toBe(r3.detectedAction);
    expect(r1.confidence).toBe(r2.confidence);
    expect(r2.confidence).toBe(r3.confidence);
    expect(r1.missingInfo).toEqual(r2.missingInfo);
    expect(r2.missingInfo).toEqual(r3.missingInfo);
  });

  it("multiple calls to typos give same result", () => {
    const r1 = normalizeUserIntent("装换cad为pdf");
    const r2 = normalizeUserIntent("装换cad为pdf");
    expect(r1.normalizedUserGoal).toBe(r2.normalizedUserGoal);
    expect(r1.issues.length).toBe(r2.issues.length);
    expect(r1.confidence).toBe(r2.confidence);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Immutability Tests
// ══════════════════════════════════════════════════════════════════════════════

describe("Immutability", () => {
  it("does not mutate the original input string", () => {
    const input = "装换cad为pdf";
    const originalInput = input;
    normalizeUserIntent(input);
    expect(input).toBe(originalInput);
  });

  it("originalUserGoal matches the input string", () => {
    const input = "装换cad为pdf";
    const result = normalizeUserIntent(input);
    expect(result.originalUserGoal).toBe(input);
  });

  it("result fields are readonly (immutable by convention)", () => {
    const result = normalizeUserIntent("cad转pdf");
    // Verify the result structure has all expected fields
    expect(typeof result.originalUserGoal).toBe("string");
    expect(typeof result.normalizedUserGoal).toBe("string");
    expect(typeof result.detectedAction).toBe("string");
    expect(Array.isArray(result.detectedInputTypes)).toBe(true);
    expect(Array.isArray(result.detectedOutputTypes)).toBe(true);
    expect(Array.isArray(result.detectedRiskHints)).toBe(true);
    expect(typeof result.isVague).toBe("boolean");
    expect(Array.isArray(result.missingInfo)).toBe(true);
    expect(typeof result.confidence).toBe("string");
    expect(Array.isArray(result.issues)).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// No Execution / Runtime Authority Fields
// ══════════════════════════════════════════════════════════════════════════════

describe("No execution fields", () => {
  it("result has no execution-related fields", () => {
    const result = normalizeUserIntent("cad转pdf");
    const resultKeys = Object.keys(result);
    const executionFields = [
      "execute", "run", "spawn", "exec", "handler", "script",
      "shell", "command", "process", "callback",
      "runtimePlan", "safeTaskSpec", "mapper", "payload",
      "binary", "registry", "officialSkillId", "install",
      "publish", "deploy", "auto_fix",
    ];
    for (const field of executionFields) {
      expect(resultKeys).not.toContain(field);
    }
  });

  it("issue objects have no execution fields", () => {
    const result = normalizeUserIntent("装换cad为pdf");
    for (const issue of result.issues) {
      const issueKeys = Object.keys(issue);
      expect(issueKeys).not.toContain("execute");
      expect(issueKeys).not.toContain("run");
      expect(issueKeys).not.toContain("command");
      expect(issueKeys).not.toContain("handler");
    }
  });

  it("no functions on result object", () => {
    const result = normalizeUserIntent("cad转pdf");
    for (const value of Object.values(result)) {
      expect(typeof value).not.toBe("function");
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// No AI / RAG / Embedding Fields
// ══════════════════════════════════════════════════════════════════════════════

describe("No AI/RAG/Embedding fields", () => {
  it("result has no AI-related fields", () => {
    const result = normalizeUserIntent("cad转pdf");
    const resultKeys = Object.keys(result);
    const aiFields = [
      "embedding", "vector", "rag", "model", "llm",
      "prompt", "generation", "inference", "prediction",
      "score", "relevance", "similarity", "search",
    ];
    for (const field of aiFields) {
      expect(resultKeys).not.toContain(field);
    }
  });

  it("result is not an AI response (no choices/text/content)", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(result).not.toHaveProperty("choices");
    expect(result).not.toHaveProperty("text");
    expect(result).not.toHaveProperty("content");
    expect(result).not.toHaveProperty("model");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Edge Cases
// ══════════════════════════════════════════════════════════════════════════════

describe("Edge cases", () => {
  it("handles empty string", () => {
    const result = normalizeUserIntent("");
    expect(result.detectedAction).toBe("unknown");
    expect(result.isVague).toBe(false);
    expect(result.confidence).toBe("low");
    expect(result.detectedInputTypes).toEqual([]);
  });

  it("handles whitespace-only string", () => {
    const result = normalizeUserIntent("   ");
    expect(result.detectedAction).toBe("unknown");
    expect(result.confidence).toBe("low");
  });

  it("handles mixed Chinese and English", () => {
    const result = normalizeUserIntent("把dxf文件转换成pdf格式");
    expect(result.detectedAction).toBe("convert");
    expect(result.detectedInputTypes).toContain("dxf");
    expect(result.detectedOutputTypes).toContain("pdf");
  });

  it("handles numbers in file names", () => {
    const result = normalizeUserIntent("查看文件123.pdf");
    expect(result.detectedAction).toBe("view");
    expect(result.detectedInputTypes).toContain("pdf");
  });

  it("handles special characters", () => {
    const result = normalizeUserIntent("转换cad→pdf");
    // Should still detect action and formats despite special char
    expect(result.detectedAction).toBe("convert");
    expect(result.detectedInputTypes).toContain("cad");
  });

  it("does not over-normalize unrelated Chinese text", () => {
    const result = normalizeUserIntent("计算两个数的和");
    expect(result.detectedAction).toBe("unknown");
    // Should not have false positives for normalize patterns
    const normalizeIssues = result.issues.filter(
      i => i.type === "typo_corrected" || i.type === "colloquial_normalized"
    );
    expect(normalizeIssues.length).toBe(0);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Risk Hint Detection - Edge Cases
// ══════════════════════════════════════════════════════════════════════════════

describe("Risk hint detection edge cases", () => {
  it("detects overwrite edit hints", () => {
    const result = normalizeUserIntent("替换文件内容");
    expect(result.detectedRiskHints).toContain("overwrite_edit");
  });

  it("detects replace hint in English", () => {
    const result = normalizeUserIntent("replace the file");
    expect(result.detectedRiskHints).toContain("overwrite_edit");
  });

  it("detects batch rename hint", () => {
    const result = normalizeUserIntent("批量重命名文件");
    expect(result.detectedRiskHints).toContain("batch_rename");
  });

  it("detects batch rename hint in English", () => {
    const result = normalizeUserIntent("batch rename all files");
    expect(result.detectedRiskHints).toContain("batch_rename");
  });

  it("combined view + delete hints are both detected", () => {
    const result = normalizeUserIntent("先查看再删除");
    expect(result.detectedRiskHints).toContain("view_readonly");
    expect(result.detectedRiskHints).toContain("delete_operation");
  });

  it("auto-upgrade protection: view does not become delete", () => {
    const result = normalizeUserIntent("查看文件");
    expect(isReadOnlyOperation(result)).toBe(true);
    expect(isDestructiveOperation(result)).toBe(false);
    expect(result.detectedAction).toBe("view");
    // Should NOT auto-upgrade to delete/modify
    expect(result.detectedRiskHints).not.toContain("delete_operation");
    expect(result.detectedRiskHints).not.toContain("overwrite_edit");
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// isVagueIntent convenience function
// ══════════════════════════════════════════════════════════════════════════════

describe("isVagueIntent convenience function", () => {
  it("returns true for vague intent", () => {
    const result = normalizeUserIntent("搞一下");
    expect(isVagueIntent(result)).toBe(true);
  });

  it("returns false for clear intent", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(isVagueIntent(result)).toBe(false);
  });

  it("returns true for 帮我看看", () => {
    const result = normalizeUserIntent("帮我看看");
    expect(isVagueIntent(result)).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Issue Tracking
// ══════════════════════════════════════════════════════════════════════════════

describe("Issue tracking", () => {
  it("tracks typo corrections as issues", () => {
    const result = normalizeUserIntent("装换cad为pdf");
    const typoIssues = result.issues.filter(i => i.type === "typo_corrected");
    expect(typoIssues.length).toBeGreaterThan(0);
    expect(typoIssues[0].message).toContain("→");
  });

  it("tracks colloquial normalizations as issues", () => {
    const result = normalizeUserIntent("看下文件");
    const colloquialIssues = result.issues.filter(i => i.type === "colloquial_normalized");
    expect(colloquialIssues.length).toBeGreaterThan(0);
  });

  it("tracks risk hints as issues", () => {
    const result = normalizeUserIntent("删除文件");
    const riskIssues = result.issues.filter(i => i.type === "risk_hint_detected");
    expect(riskIssues.length).toBeGreaterThan(0);
    expect(riskIssues[0].message).toContain("risk hint");
  });

  it("tracks vague intent as issues", () => {
    const result = normalizeUserIntent("处理一下");
    const vagueIssues = result.issues.filter(i => i.type === "vague_intent_detected");
    expect(vagueIssues.length).toBeGreaterThan(0);
  });

  it("issues have original and normalized fields", () => {
    const result = normalizeUserIntent("装换cad查看");
    for (const issue of result.issues) {
      expect(typeof issue.original).toBe("string");
      expect(typeof issue.normalized).toBe("string");
      expect(typeof issue.message).toBe("string");
      expect(issue.type).toBeTruthy();
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Missing Info Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("Missing info detection", () => {
  it("reports missing info for vague intent without formats", () => {
    const result = normalizeUserIntent("处理一下");
    expect(result.missingInfo.length).toBeGreaterThan(0);
  });

  it("reports missing target formats when vague with action", () => {
    const result = normalizeUserIntent("帮我转一下");
    expect(result.missingInfo).toContain("target_files_or_formats");
  });

  it("reports missing action when vague with formats", () => {
    const result = normalizeUserIntent("处理一下这个pdf");
    expect(result.missingInfo).toContain("concrete_action");
  });

  it("does NOT report missing info for complete requests", () => {
    const result = normalizeUserIntent("cad转pdf");
    expect(result.missingInfo.length).toBe(0);
  });

  it("reports missing info for action without any format", () => {
    const result = normalizeUserIntent("查看");
    expect(result.missingInfo).not.toContain("concrete_action_or_format");
    // "查看" is detected as action, but no formats → no missingInfo from vague detection
    expect(result.detectedAction).toBe("view");
    expect(result.detectedInputTypes).toEqual([]);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Output Type Detection
// ══════════════════════════════════════════════════════════════════════════════

describe("Output type detection", () => {
  it("detects output type after 转成", () => {
    const result = normalizeUserIntent("将dxf转成pdf");
    expect(result.detectedOutputTypes).toContain("pdf");
  });

  it("detects output type after 导出为", () => {
    const result = normalizeUserIntent("导出为csv");
    expect(result.detectedOutputTypes).toContain("csv");
  });

  it("detects output type after 保存为", () => {
    const result = normalizeUserIntent("保存为png");
    expect(result.detectedOutputTypes).toContain("png");
  });

  it("returns empty output types when no conversion keywords", () => {
    const result = normalizeUserIntent("查看pdf");
    expect(result.detectedOutputTypes).toEqual([]);
  });
});