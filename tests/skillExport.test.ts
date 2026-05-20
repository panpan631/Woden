import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  exportTxt,
  exportMarkdown,
  exportJson,
  exportSkillAsTxt,
  exportSkillAsMarkdown,
  exportSkillAsJson,
} from "../renderer/utils/skillExport";

// ── Mock data ───────────────────────────────────────────────────────────────

const mockSteps = [
  {
    label: "产品定位",
    fields: [
      { id: "f1_1", label: "目标用户群体", placeholder: "描述你的目标用户", type: "textarea" as const },
      { id: "f1_2", label: "核心痛点", placeholder: "用户面临的核心问题", type: "textarea" as const },
    ],
  },
  {
    label: "商业模式",
    fields: [
      { id: "f2_1", label: "商业模式类型", placeholder: "SaaS / 订阅 / 广告等", type: "textarea" as const },
    ],
  },
];

const mockFormData: Record<string, string> = {
  f1_1: "年轻职场人士，25-35岁",
  f1_2: "时间管理效率低下",
  f2_1: "SaaS订阅模式",
};

const mockAiAnalysis = "## 核心洞察\n该产品定位清晰，目标用户画像准确。";

// ── Tests ───────────────────────────────────────────────────────────────────

describe("skillExport", () => {
  beforeEach(() => {
    // Mock URL.createObjectURL and window.open for PDF/Word tests
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:mock"),
      revokeObjectURL: vi.fn(),
    });
  });

  // ── TXT Export ────────────────────────────────────────────────────────

  describe("exportSkillAsTxt", () => {
    it("should generate text containing all step content", () => {
      const content = exportTxt({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: mockAiAnalysis,
      });

      // Should contain skill name and mode
      expect(content).toContain("产品思维");
      expect(content).toContain("构建模式");

      // Should contain all steps
      expect(content).toContain("产品定位");
      expect(content).toContain("商业模式");

      // Should contain field values
      expect(content).toContain("年轻职场人士，25-35岁");
      expect(content).toContain("SaaS订阅模式");

      // Should contain AI analysis
      expect(content).toContain("核心洞察");

      // Should contain export time
      expect(content).toMatch(/导出时间：\d{4}/);
    });

    it("should handle missing AI analysis gracefully", () => {
      const content = exportTxt({
        skillName: "测试技能",
        modeLabel: "分析模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: null,
      });

      expect(content).toContain("测试技能");
      expect(content).not.toContain("AI 分析报告");
    });

    it("should show fallback text for empty fields", () => {
      const content = exportTxt({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: [
          {
            label: "测试步骤",
            fields: [{ label: "空字段", value: "" }],
          },
        ],
        aiAnalysis: null,
      });

      expect(content).toContain("空字段");
      expect(content).toContain("（未填写）");
    });
  });

  // ── Markdown Export ────────────────────────────────────────────────────

  describe("exportSkillAsMarkdown", () => {
    it("should generate valid markdown with headers", () => {
      const content = exportMarkdown({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: mockAiAnalysis,
      });

      // Should have markdown headers
      expect(content).toMatch(/^# /);
      expect(content).toContain("## 产品定位");
      expect(content).toContain("## 商业模式");

      // Should have bold field labels
      expect(content).toContain("**目标用户群体**");
      expect(content).toContain("**商业模式类型**");

      // Should have AI analysis section
      expect(content).toContain("## AI 分析报告");
    });

    it("should structure content in the correct order", () => {
      const content = exportMarkdown({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: mockAiAnalysis,
      });

      const lines = content.split("\n");
      const titleIdx = lines.findIndex((l) => l.startsWith("# 产品思维"));
      const step1Idx = lines.findIndex((l) => l.includes("## 产品定位"));
      const step2Idx = lines.findIndex((l) => l.includes("## 商业模式"));
      const aiIdx = lines.findIndex((l) => l.includes("## AI 分析报告"));

      expect(titleIdx).toBeGreaterThanOrEqual(0);
      expect(step1Idx).toBeGreaterThan(titleIdx);
      expect(step2Idx).toBeGreaterThan(step1Idx);
      expect(aiIdx).toBeGreaterThan(step2Idx);
    });
  });

  // ── JSON Export ────────────────────────────────────────────────────────

  describe("exportSkillAsJson", () => {
    it("should generate valid JSON that can be parsed", () => {
      const content = exportJson({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: mockAiAnalysis,
      });

      // Should be valid JSON
      const parsed = JSON.parse(content);
      expect(parsed).toBeDefined();

      // Should have correct structure
      expect(parsed.title).toBe("产品思维");
      expect(parsed.mode).toBe("构建模式");
      expect(parsed.exportTime).toBeDefined();
    });

    it("should include all step data", () => {
      const content = exportJson({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: mockAiAnalysis,
      });

      const parsed = JSON.parse(content);

      // Should have step data
      expect(parsed.steps).toBeDefined();
      expect(parsed.steps["产品定位"]).toBeDefined();
      expect(parsed.steps["产品定位"]["目标用户群体"]).toBe("年轻职场人士，25-35岁");
      expect(parsed.steps["商业模式"]).toBeDefined();
      expect(parsed.steps["商业模式"]["商业模式类型"]).toBe("SaaS订阅模式");
    });

    it("should include AI analysis data", () => {
      const content = exportJson({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: mockAiAnalysis,
      });

      const parsed = JSON.parse(content);
      expect(parsed.aiAnalysis).toContain("核心洞察");
    });

    it("should handle null AI analysis", () => {
      const content = exportJson({
        skillName: "产品思维",
        modeLabel: "构建模式",
        steps: mockSteps.map((s) => ({
          label: s.label,
          fields: s.fields.map((f) => ({
            label: f.label,
            value: mockFormData[f.id] || "",
          })),
        })),
        aiAnalysis: null,
      });

      const parsed = JSON.parse(content);
      expect(parsed.aiAnalysis).toBeNull();
    });
  });

  // ── Convenience wrapper functions ─────────────────────────────────────

  describe("convenience wrapper functions", () => {
    it("exportSkillAsTxt should create a download blob", () => {
      // Mock document.createElement
      const clickMock = vi.fn();
      const mockAnchor = { href: "", download: "", click: clickMock } as any;
      vi.spyOn(document, "createElement").mockReturnValue(mockAnchor);

      exportSkillAsTxt("产品思维", "构建模式", mockSteps, mockFormData, mockAiAnalysis);

      expect(clickMock).toHaveBeenCalled();
      expect(mockAnchor.download).toContain(".txt");
    });

    it("exportSkillAsMarkdown should create a download blob", () => {
      const clickMock = vi.fn();
      const mockAnchor = { href: "", download: "", click: clickMock } as any;
      vi.spyOn(document, "createElement").mockReturnValue(mockAnchor);

      exportSkillAsMarkdown("产品思维", "构建模式", mockSteps, mockFormData, mockAiAnalysis);

      expect(clickMock).toHaveBeenCalled();
      expect(mockAnchor.download).toContain(".md");
    });

    it("exportSkillAsJson should create a download blob", () => {
      const clickMock = vi.fn();
      const mockAnchor = { href: "", download: "", click: clickMock } as any;
      vi.spyOn(document, "createElement").mockReturnValue(mockAnchor);

      exportSkillAsJson("产品思维", "构建模式", mockSteps, mockFormData, mockAiAnalysis);

      expect(clickMock).toHaveBeenCalled();
      expect(mockAnchor.download).toContain(".json");
    });
  });
});
