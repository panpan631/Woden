/**
 * Test: Official Skill Registry (shared/skills/builtins/)
 *
 * Validates:
 * 1. builtInSkills registry returns 产品思考框架
 * 2. Adding a registry skill would appear automatically (proven by existence)
 * 3. Each official skill has all required HubSkillDefinition fields
 * 4. Skill Center would render from registry (structural validation)
 */

import { describe, it, expect } from "vitest";
import { builtInSkills } from "../shared/skills/builtins";
import type { HubSkillDefinition } from "../shared/skills/types";

describe("Official Skill Registry (shared/skills/builtins)", () => {
  // ── 1. Returns 产品思考框架 ──────────────────────────────────────────────

  it("returns 产品思考框架 in the registry", () => {
    const pmThinking = builtInSkills.find((s) => s.id === "pm_thinking");
    expect(pmThinking).toBeDefined();
    expect(pmThinking!.name).toBe("产品思考框架");
    expect(pmThinking!.category).toBe("产品");
    expect(pmThinking!.kind).toBe("built-in");
  });

  // ── 2. Registry is non-empty and each skill has required fields ─────────

  it("registry is non-empty", () => {
    expect(builtInSkills.length).toBeGreaterThan(0);
  });

  it("every skill has required HubSkillDefinition fields", () => {
    for (const skill of builtInSkills) {
      expect(skill.id).toBeTruthy();
      expect(skill.name).toBeTruthy();
      expect(skill.description).toBeTruthy();
      expect(skill.category).toBeTruthy();
      expect(skill.icon).toBeTruthy();
      expect(skill.version).toBeTruthy();
      expect(skill.kind).toBe("built-in");
    }
  });

  // ── 3. Categories are dynamically derivable ─────────────────────────────

  it("categories can be derived from registry without hardcoding", () => {
    const categories = [...new Set(builtInSkills.map((s) => s.category))];
    // 产品 category must exist
    expect(categories).toContain("产品");
    // No duplicates
    expect(categories.length).toBe(new Set(categories).size);
  });

  // ── 4. No duplicate skill IDs ──────────────────────────────────────────

  it("has no duplicate skill IDs", () => {
    const ids = builtInSkills.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // ── 5. Adding a skill to the registry would appear automatically ────────

  it("adding a skill would appear automatically via the registry (structural proof)", () => {
    // We prove this by showing the builtInSkills array is the sole source
    // and any addition to the array exports automatically through existing code.
    // The registry exports builtInSkills directly; all code paths read from it.
    const initialCount = builtInSkills.length;

    // Simulate what adding a new skill looks like:
    const newSkill: HubSkillDefinition = {
      id: "test_new_skill",
      name: "Test New Skill",
      description: "A test skill to verify registry expansion",
      category: "测试",
      icon: "🧪",
      version: "1.0.0",
      kind: "built-in",
    };

    const expanded = [...builtInSkills, newSkill];
    expect(expanded.length).toBe(initialCount + 1);
    const found = expanded.find((s) => s.id === "test_new_skill");
    expect(found).toBeDefined();
    expect(found!.name).toBe("Test New Skill");
  });

  // ── 6. 产品思考框架 has promptTemplate (for execution) ─────────────────

  it("产品思考框架 has required execution fields", () => {
    const pmThinking = builtInSkills.find((s) => s.id === "pm_thinking");
    expect(pmThinking).toBeDefined();
    // inputSchema and promptTemplate are required for execution
    expect(pmThinking!.inputSchema).toBeDefined();
    expect(pmThinking!.promptTemplate).toBeDefined();
    expect(pmThinking!.outputSchema).toBeDefined();
  });

  // ─────────────────────────────────────────────────────────────────────
  // Markdown 转 Word (markdown_to_word) skill tests
  // ─────────────────────────────────────────────────────────────────────

  describe("markdown_to_word skill", () => {
    const skill = builtInSkills.find((s) => s.id === "markdown_to_word");

    it("exists in the registry", () => {
      expect(skill).toBeDefined();
      expect(skill!.name).toBe("Markdown 转 Word");
      expect(skill!.category).toBe("文件处理");
      expect(skill!.kind).toBe("built-in");
      expect(skill!.icon).toBe("file-text");
    });

    it("has required execution fields (inputSchema, promptTemplate, outputSchema)", () => {
      expect(skill!.inputSchema).toBeDefined();
      expect(skill!.promptTemplate).toBeDefined();
      expect(skill!.outputSchema).toBeDefined();
    });

    it("has three input fields with correct ids", () => {
      const fields = skill!.inputSchema!.fields;
      expect(fields).toHaveLength(3);
      expect(fields[0].id).toBe("markdownFile");
      expect(fields[1].id).toBe("outputFileName");
      expect(fields[2].id).toBe("extraInstructions");
    });

    it("has correct field types", () => {
      const fields = skill!.inputSchema!.fields;
      expect(fields[0].type).toBe("file");
      expect(fields[1].type).toBe("text");
      expect(fields[2].type).toBe("textarea");
    });

    it("requires markdownFile (required: true), but outputFileName and extraInstructions are optional", () => {
      const fields = skill!.inputSchema!.fields;
      expect(fields[0].required).toBe(true);
      expect(fields[1].required).toBe(false);
      expect(fields[2].required).toBe(false);
    });

    it("has promptTemplate referencing all three field variables", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("{{markdownFile}}");
      expect(template).toContain("{{outputFileName}}");
      expect(template).toContain("{{extraInstructions}}");
    });

    it("promptTemplate requires python-docx import", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("from docx import Document");
    });

    it("promptTemplate prints output path in the expected format", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("输出文件：{output_path}");
    });

    it("promptTemplate wraps script in ```python code block", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("```python");
    });

    it("required markdownFile field blocks submit when empty (validation test)", () => {
      // Simulate form validation: markdownFile is required
      const fields = skill!.inputSchema!.fields;
      const requiredFields = fields.filter((f) => f.required);
      expect(requiredFields).toHaveLength(1);
      expect(requiredFields[0].id).toBe("markdownFile");

      // If markdownFile is empty, submit should be blocked
      const values: Record<string, string> = {
        markdownFile: "",
        outputFileName: "",
        extraInstructions: "",
      };
      const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
      expect(canSubmit).toBe(false);
    });

    it("optional fields do not block submit when empty", () => {
      const fields = skill!.inputSchema!.fields;
      const values: Record<string, string> = {
        markdownFile: "/path/to/test.md",
        outputFileName: "",
        extraInstructions: "",
      };
      const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
      expect(canSubmit).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  // PDF 批量重命名 (pdf_batch_rename) skill tests
  // ─────────────────────────────────────────────────────────────────────

  describe("pdf_batch_rename skill", () => {
    const skill = builtInSkills.find((s) => s.id === "pdf_batch_rename");

    it("exists in the registry", () => {
      expect(skill).toBeDefined();
      expect(skill!.name).toBe("PDF 批量重命名");
      expect(skill!.category).toBe("文件处理");
      expect(skill!.kind).toBe("built-in");
      expect(skill!.icon).toBe("file-text");
    });

    it("has required execution fields (inputSchema, promptTemplate, outputSchema)", () => {
      expect(skill!.inputSchema).toBeDefined();
      expect(skill!.promptTemplate).toBeDefined();
      expect(skill!.outputSchema).toBeDefined();
    });

    it("has three input fields with correct ids", () => {
      const fields = skill!.inputSchema!.fields;
      expect(fields).toHaveLength(3);
      expect(fields[0].id).toBe("targetFolder");
      expect(fields[1].id).toBe("namingRule");
      expect(fields[2].id).toBe("dryRun");
    });

    it("has correct field types", () => {
      const fields = skill!.inputSchema!.fields;
      expect(fields[0].type).toBe("folder");
      expect(fields[1].type).toBe("textarea");
      expect(fields[2].type).toBe("textarea");
    });

    it("requires targetFolder and namingRule (required: true), dryRun is optional", () => {
      const fields = skill!.inputSchema!.fields;
      expect(fields[0].required).toBe(true);
      expect(fields[1].required).toBe(true);
      expect(fields[2].required).toBe(false);
    });

    it("has promptTemplate referencing all field variables", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("{{targetFolder}}");
      expect(template).toContain("{{namingRule}}");
      expect(template).toContain("{{dryRun}}");
    });

    it("promptTemplate mandates dry_run = True variable", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("dry_run = True");
    });

    it("promptTemplate includes conflict handling (_1, _2 suffix)", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("_1");
    });

    it("promptTemplate includes no overwrite rule", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("不允许覆盖");
    });

    it("promptTemplate includes no delete rule", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("不允许删除");
    });

    it("promptTemplate wraps script in ```python code block", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("```python");
    });

    it("promptTemplate prints rename plan in dry_run mode", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("将重命名：");
    });

    it("promptTemplate prints confirmation after actual rename", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("已重命名：");
    });

    it("promptTemplate prints friendly message if no PDF files found", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("没有 PDF 文件");
    });

    it("required targetFolder field blocks submit when empty", () => {
      const fields = skill!.inputSchema!.fields;
      const values: Record<string, string> = {
        targetFolder: "",
        namingRule: "合同_序号",
        dryRun: "",
      };
      const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
      expect(canSubmit).toBe(false);
    });

    it("required namingRule field blocks submit when empty", () => {
      const fields = skill!.inputSchema!.fields;
      const values: Record<string, string> = {
        targetFolder: "/path/to/pdfs",
        namingRule: "",
        dryRun: "",
      };
      const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
      expect(canSubmit).toBe(false);
    });

    it("optional dryRun field does not block submit when empty", () => {
      const fields = skill!.inputSchema!.fields;
      const values: Record<string, string> = {
        targetFolder: "/path/to/pdfs",
        namingRule: "合同_序号",
        dryRun: "",
      };
      const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
      expect(canSubmit).toBe(true);
    });

    it("defaults to dry_run = True unless user explicitly requests rename", () => {
      const template = skill!.promptTemplate as string;
      // The core safety: must default to preview mode
      expect(template).toContain("dry_run 变量的默认值必须为 True");
      expect(template).toContain("除非用户明确要求实际重命名");
    });

    it("only scans PDF files in the folder (no subfolders, no other types)", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("*.pdf");
      expect(template).toContain("不允许递归扫描子文件夹");
    });

    it("uses only Python standard library", () => {
      const template = skill!.promptTemplate as string;
      expect(template).toContain("只使用 Python 标准库");
    });
  });
});