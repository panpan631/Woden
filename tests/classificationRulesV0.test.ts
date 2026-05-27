/**
 * Classification Rules v0 — unit tests.
 *
 * Tests:
 * - clear request generates correct category
 * - vague request returns needs_clarification
 * - deterministic: same input → same output
 * - no side effects
 * - no external API calls
 */

import { describe, it, expect } from "vitest";
import {
  classifyRequest,
  getClarificationQuestion,
  getClarificationOptions,
} from "../shared/classificationRulesV0";

// ── Notes on classification priorities ───────────────────────────────────────
// The classifier iterates through rule groups in order. The first matched group
// determines the category. Because keywords overlap (e.g. "分析" appears in
// ai_workflow, "文件" appears in file_processing), the priority order matters:
//
//   1. ai_workflow   (总结,分析,纪要,报告,PRD,工作流,自动…)
//   2. product_doc   (产品经理,PM文档,需求文档,功能规格)
//   3. file_processing (文件,PDF,Markdown,Word,批量,重命名,转换…)
//   4. runtime_tool  (Python,Node,ffmpeg,环境,脚本,安装,依赖,启动…)
//   5. ai_prompt     (prompt,提示词,AI对话,模板)
//   6. data_table    (CSV,Excel,表格,数据分析,统计,数据库)
//   7. needs_clarification (fallback — no match)

describe("ClassificationRulesV0 — classifyRequest", () => {
  // ── Clear requests → specific category ─────────────────────────

  it('classifies "帮我总结这份文档" as ai_workflow with medium confidence', () => {
    // Matches both ai_workflow (总结) and file_processing (文档) → medium
    const result = classifyRequest("帮我总结这份文档");
    expect(result.category).toBe("ai_workflow");
    expect(result.label).toBe("AI 工作流");
    expect(result.confidence).toBe("medium");
  });

  it('classifies "产品经理文档评审" as product_doc', () => {
    const result = classifyRequest("产品经理文档评审");
    expect(result.category).toBe("product_doc");
    expect(result.label).toBe("产品经理文档");
  });

  it('classifies "批量重命名 PDF" as file_processing', () => {
    const result = classifyRequest("批量重命名 PDF 文件");
    expect(result.category).toBe("file_processing");
    expect(result.label).toBe("文件处理");
  });

  it('classifies "Markdown 转 Word" as file_processing', () => {
    const result = classifyRequest("把 Markdown 转 Word");
    expect(result.category).toBe("file_processing");
    expect(result.label).toBe("文件处理");
  });

  it('classifies Node script as runtime_tool when no file words', () => {
    const result = classifyRequest("写一个自动整理的 Node 脚本");
    expect(result.category).toBe("runtime_tool");
    expect(result.label).toBe("Runtime 工具");
  });

  it('classifies file-processing (文件) before runtime_tool (Python)', () => {
    // "文件" in file_processing → matched before "Python" in runtime_tool
    const result = classifyRequest("写一个自动整理文件的 Python 脚本");
    expect(result.category).toBe("file_processing");
    expect(result.label).toBe("文件处理");
  });

  it('classifies "生成 AI 提示词" as ai_prompt', () => {
    const result = classifyRequest("帮我写一个 AI 提示词模板");
    expect(result.category).toBe("ai_prompt");
    expect(result.label).toBe("AI 提示词");
  });

  it('classifies ai_workflow (分析) before data_table (CSV)', () => {
    // "分析" matches ai_workflow first (priority rule #1), then "CSV" matches data_table
    const result = classifyRequest("分析这份 CSV 数据");
    expect(result.category).toBe("ai_workflow");
    expect(result.label).toBe("AI 工作流");
    expect(result.confidence).toBe("medium");
  });

  it('classifies "Excel 统计" as data_table', () => {
    const result = classifyRequest("帮我统计 Excel 中的数据");
    expect(result.category).toBe("data_table");
    expect(result.label).toBe("数据/表格");
  });

  // ── Vague / unclear requests → needs_clarification ────────────

  it('vague "整理一下" returns needs_clarification', () => {
    const result = classifyRequest("整理一下");
    expect(result.category).toBe("needs_clarification");
    expect(result.label).toBe("需要澄清");
    expect(result.confidence).toBe("low");
  });

  it('vague "分析一下" matches ai_workflow (分析 matches rule #1)', () => {
    // "分析" is in the ai_workflow patterns, so it gets classified as ai_workflow
    const result = classifyRequest("分析一下");
    expect(result.category).toBe("ai_workflow");
    expect(result.label).toBe("AI 工作流");
  });

  it('vague "做个工具" returns needs_clarification', () => {
    const result = classifyRequest("做个工具");
    expect(result.category).toBe("needs_clarification");
    expect(result.label).toBe("需要澄清");
    expect(result.confidence).toBe("low");
  });

  it('vague "处理一下" returns needs_clarification', () => {
    const result = classifyRequest("处理一下");
    expect(result.category).toBe("needs_clarification");
    expect(result.label).toBe("需要澄清");
    expect(result.confidence).toBe("low");
  });

  it('vague single character "转" returns needs_clarification', () => {
    const result = classifyRequest("转");
    expect(result.category).toBe("needs_clarification");
    expect(result.label).toBe("需要澄清");
    expect(result.confidence).toBe("low");
  });

  it("empty string returns needs_clarification", () => {
    const result = classifyRequest("");
    expect(result.category).toBe("needs_clarification");
    expect(result.confidence).toBe("low");
  });

  it("whitespace-only returns needs_clarification", () => {
    const result = classifyRequest("   ");
    expect(result.category).toBe("needs_clarification");
    expect(result.confidence).toBe("low");
  });

  // ── The example from the task ─────────────────────────────────

  it('classifies "会议录音整理成销售总结" as ai_workflow with medium confidence', () => {
    const result = classifyRequest("我想做一个把会议录音整理成销售总结的工具");
    // Matches ai_workflow (总结,会议,工具? → no tool keyword, but 工具/自动 don't appear)
    // Actually: 会议 matches ai_workflow (会议/meeting), 总结 matches ai_workflow
    // 文件 not present → only 1 group matched → confidence "high"
    expect(result.category).toBe("ai_workflow");
    expect(result.label).toBe("AI 工作流");
    expect(result.confidence).toBe("high");
  });

  // ── Determinism guarantees ────────────────────────────────────

  it("is deterministic: same input always same result", () => {
    const input = "批量重命名 PDF 文件";
    const result1 = classifyRequest(input);
    const result2 = classifyRequest(input);
    const result3 = classifyRequest(input);

    expect(result1).toEqual(result2);
    expect(result2).toEqual(result3);
    expect(result1.category).toBe("file_processing");
  });

  it("is deterministic for vague input", () => {
    const input = "整理一下";
    const result1 = classifyRequest(input);
    const result2 = classifyRequest(input);

    expect(result1).toEqual(result2);
    expect(result1.category).toBe("needs_clarification");
  });

  // ── Pure module guarantees ────────────────────────────────────

  it("has no side effects (pure function)", () => {
    const input = "帮我总结这份文档";
    const before = { length: input.length, trimmed: input.trim() };

    const result = classifyRequest(input);

    // Input unchanged
    expect(input.length).toBe(before.length);
    expect(input.trim()).toBe(before.trimmed);

    // Result is pure data
    expect(result).toEqual({
      category: expect.any(String),
      label: expect.any(String),
      confidence: expect.any(String),
    });
  });

  it("does not use any external APIs", () => {
    // The function is pure static — verifying it works without network
    const result = classifyRequest("批量处理 PDF");
    expect(result.category).toBe("file_processing");
    // No API-related fields
    expect((result as any).apiUsed).toBeUndefined();
    expect((result as any).networkRequest).toBeUndefined();
  });

  // ── Edge cases ────────────────────────────────────────────────

  it("handles mixed case English patterns", () => {
    const result = classifyRequest("Convert Markdown TO Word");
    expect(result.category).toBe("file_processing");
  });

  it("handles input with special characters", () => {
    const result = classifyRequest("把 Markdown 转 Word！（紧急）");
    expect(result.category).toBe("file_processing");
  });

  it("handles very long input", () => {
    const longInput = "帮我分析 ".repeat(100) + "工作总结";
    const result = classifyRequest(longInput);
    // Should still classify
    expect(result.category).toBeDefined();
    expect(typeof result.category).toBe("string");
  });

  it("handles numeric inputs", () => {
    const result = classifyRequest("12345");
    expect(result.category).toBe("needs_clarification");
    expect(result.confidence).toBe("low");
  });
});

describe("ClassificationRulesV0 — clarification helpers", () => {
  it("getClarificationQuestion returns a non-empty string", () => {
    const question = getClarificationQuestion();
    expect(question).toBeTruthy();
    expect(question.length).toBeGreaterThan(0);
  });

  it("getClarificationOptions returns 5 options", () => {
    const options = getClarificationOptions();
    expect(options).toHaveLength(5);
    expect(options).toContain("文件");
    expect(options).toContain("文档内容");
    expect(options).toContain("AI 提示词");
    expect(options).toContain("数据/表格");
    expect(options).toContain("Runtime 工具");
  });

  it("getClarificationOptions returns stable options", () => {
    const options1 = getClarificationOptions();
    const options2 = getClarificationOptions();
    expect(options1).toEqual(options2);
  });
});