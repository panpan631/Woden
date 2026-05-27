/**
 * Runtime Workspace Input Preview v0 — Tests
 *
 * Tests for the deterministic RuntimePattern → RuntimeWorkspaceInputPreview builder.
 *
 * ===== BOUNDARIES =====
 * - Tests verify input panel preview logic only, NO execution
 * - NO IPC calls, NO shell commands, NO file I/O
 * - NO file picker opening
 * - All test inputs are pure strings (runtime pattern names)
 * - NO execution verification
 */

import { describe, it, expect } from "vitest";
import {
  buildRuntimeWorkspaceInputPreview,
  validateRuntimeWorkspaceInputPreview,
  getInputPreviewBadge,
  getInputPreviewNotice,
  type RuntimeWorkspaceInputPreview,
  type InputField,
} from "../shared/runtimeWorkspaceInputPreview";

// ── 1. new_output creates file conversion input panel preview ────────────

describe("new_output creates file conversion input panel preview", () => {
  it("creates input panel preview for new_output pattern", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    expect(preview.runtimePattern).toBe("new_output");
    expect(preview.title).toContain("文件转换输入面板预览");
  });

  it("new_output preview has file selection control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    const fileField = preview.fields.find((f) => f.label === "选择输入文件");
    expect(fileField).toBeDefined();
    expect(fileField!.type).toBe("file");
    expect(fileField!.disabled).toBe(true);
  });

  it("new_output preview has output file name control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    const nameField = preview.fields.find((f) => f.label === "输出文件名");
    expect(nameField).toBeDefined();
    expect(nameField!.type).toBe("text");
    expect(nameField!.disabled).toBe(true);
  });

  it("new_output preview has output folder control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    const folderField = preview.fields.find((f) => f.label === "输出文件夹");
    expect(folderField).toBeDefined();
    expect(folderField!.type).toBe("folder");
    expect(folderField!.disabled).toBe(true);
  });

  it("new_output preview has output format control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    const formatField = preview.fields.find((f) => f.label === "输出格式");
    expect(formatField).toBeDefined();
    expect(formatField!.type).toBe("select");
    expect(formatField!.disabled).toBe(true);
  });

  it("new_output preview has pre-execution confirmation control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    const confirmField = preview.fields.find((f) => f.label === "执行前确认");
    expect(confirmField).toBeDefined();
    expect(confirmField!.type).toBe("checkbox");
    expect(confirmField!.disabled).toBe(true);
  });

  it("new_output preview has all 5 fields", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    expect(preview.fields).toHaveLength(5);
  });
});

// ── 2. ai_workflow creates AI workflow input panel preview ──────────────

describe("ai_workflow creates AI workflow input panel preview", () => {
  it("creates input panel preview for ai_workflow pattern", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    expect(preview.runtimePattern).toBe("ai_workflow");
    expect(preview.title).toContain("AI 工作流输入面板预览");
  });

  it("ai_workflow preview has input content control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    const contentField = preview.fields.find((f) => f.label === "输入内容 / 上传文件");
    expect(contentField).toBeDefined();
    expect(contentField!.type).toBe("textarea");
    expect(contentField!.disabled).toBe(true);
  });

  it("ai_workflow preview has output document name control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    const nameField = preview.fields.find((f) => f.label === "输出文档名称");
    expect(nameField).toBeDefined();
    expect(nameField!.type).toBe("text");
    expect(nameField!.disabled).toBe(true);
  });

  it("ai_workflow preview has output format control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    const formatField = preview.fields.find((f) => f.label === "输出格式");
    expect(formatField).toBeDefined();
    expect(formatField!.type).toBe("select");
    expect(formatField!.disabled).toBe(true);
  });

  it("ai_workflow preview has AI provider control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    const providerField = preview.fields.find((f) => f.label === "AI 提供方");
    expect(providerField).toBeDefined();
    expect(providerField!.type).toBe("select");
    expect(providerField!.disabled).toBe(true);
  });

  it("ai_workflow preview has pre-execution confirmation control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    const confirmField = preview.fields.find((f) => f.label === "执行前确认");
    expect(confirmField).toBeDefined();
    expect(confirmField!.type).toBe("checkbox");
    expect(confirmField!.disabled).toBe(true);
  });

  it("ai_workflow preview has all 5 fields", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    expect(preview.fields).toHaveLength(5);
  });
});

// ── 3. inspection creates environment check input panel preview ─────────

describe("inspection creates environment check input panel preview", () => {
  it("creates input panel preview for inspection pattern", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    expect(preview.runtimePattern).toBe("inspection");
    expect(preview.title).toContain("环境检查输入面板预览");
  });

  it("inspection preview has check scope control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    const scopeField = preview.fields.find((f) => f.label === "检查范围");
    expect(scopeField).toBeDefined();
    expect(scopeField!.type).toBe("text");
    expect(scopeField!.disabled).toBe(true);
  });

  it("inspection preview has check tool control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    const toolField = preview.fields.find((f) => f.label === "检查工具");
    expect(toolField).toBeDefined();
    expect(toolField!.type).toBe("select");
    expect(toolField!.disabled).toBe(true);
  });

  it("inspection preview has output report name control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    const reportField = preview.fields.find((f) => f.label === "输出报告名称");
    expect(reportField).toBeDefined();
    expect(reportField!.type).toBe("text");
    expect(reportField!.disabled).toBe(true);
  });

  it("inspection preview has re-check toggle control", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    const recheckField = preview.fields.find((f) => f.label === "重新检查");
    expect(recheckField).toBeDefined();
    expect(recheckField!.type).toBe("checkbox");
    expect(recheckField!.disabled).toBe(true);
  });

  it("inspection preview has all 4 fields", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    expect(preview.fields).toHaveLength(4);
  });
});

// ── 4. all controls are disabled ────────────────────────────────────────

describe("all controls are disabled", () => {
  it("all fields in new_output preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });

  it("all fields in ai_workflow preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });

  it("all fields in inspection preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });

  it("all fields in read_only preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("read_only");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });

  it("all fields in interactive preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("interactive");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });

  it("all fields in unsupported preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("unsupported");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });

  it("all fields in unknown pattern preview are disabled", () => {
    const preview = buildRuntimeWorkspaceInputPreview("unknown_pattern_xyz");

    for (const field of preview.fields) {
      expect(field.disabled).toBe(true);
    }
  });
});

// ── 5. preview does not call file picker ────────────────────────────────

describe("preview does not call file picker", () => {
  it("preview object has no filePicker field", () => {
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);
      const previewAny = preview as Record<string, unknown>;

      expect(previewAny.filePicker).toBeUndefined();
      expect(previewAny.openFilePicker).toBeUndefined();
      expect(previewAny.selectFile).toBeUndefined();
      expect(previewAny.browse).toBeUndefined();
      expect(previewAny.dialog).toBeUndefined();
    }
  });

  it("preview has no execution-related fields", () => {
    const patterns = ["new_output", "ai_workflow", "inspection"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);
      const previewAny = preview as Record<string, unknown>;

      expect(previewAny.script).toBeUndefined();
      expect(previewAny.code).toBeUndefined();
      expect(previewAny.handler).toBeUndefined();
      expect(previewAny.callback).toBeUndefined();
      expect(previewAny.run).toBeUndefined();
      expect(previewAny.execute).toBeUndefined();
      expect(previewAny.shell).toBeUndefined();
      expect(previewAny.process).toBeUndefined();
    }
  });
});

// ── 6. preview does not execute runtime ─────────────────────────────────

describe("preview does not execute runtime", () => {
  it("preview notice contains non-execution disclaimer", () => {
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);

      expect(preview.notice).toContain("不会读取文件");
      expect(preview.notice).toContain("不会生成文件");
      expect(preview.notice).toContain("不会执行任务");
    }
  });

  it("preview badge is correct", () => {
    const badge = getInputPreviewBadge();
    expect(badge).toBe("输入面板预览 / 不执行");
  });

  it("default notice is correct", () => {
    const notice = getInputPreviewNotice();
    expect(notice).toContain("不会读取文件");
    expect(notice).toContain("不会生成文件");
    expect(notice).toContain("不会执行任务");
  });

  it("JSON serialized preview contains no executable content", () => {
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);
      const str = JSON.stringify(preview);

      expect(str).not.toContain("shell");
      expect(str).not.toContain("subprocess");
      expect(str).not.toContain("child_process");
      expect(str).not.toContain("spawn");
      expect(str).not.toContain("exec\"");
      expect(str).not.toContain("npm install");
      expect(str).not.toContain("pip install");
    }
  });
});

// ── 7. All patterns create valid previews ───────────────────────────────

describe("All patterns create valid previews", () => {
  it("new_output preview has correct structure", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    expect(preview.runtimePattern).toBe("new_output");
    expect(preview.title).toBeTruthy();
    expect(preview.fields.length).toBeGreaterThan(0);
    expect(preview.notice).toBeTruthy();
  });

  it("ai_workflow preview has correct structure", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    expect(preview.runtimePattern).toBe("ai_workflow");
    expect(preview.title).toBeTruthy();
    expect(preview.fields.length).toBeGreaterThan(0);
    expect(preview.notice).toBeTruthy();
  });

  it("inspection preview has correct structure", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    expect(preview.runtimePattern).toBe("inspection");
    expect(preview.title).toBeTruthy();
    expect(preview.fields.length).toBeGreaterThan(0);
    expect(preview.notice).toBeTruthy();
  });

  it("read_only preview has correct structure", () => {
    const preview = buildRuntimeWorkspaceInputPreview("read_only");

    expect(preview.runtimePattern).toBe("read_only");
    expect(preview.title).toBeTruthy();
    expect(preview.fields.length).toBeGreaterThan(0);
    expect(preview.notice).toBeTruthy();
  });

  it("interactive preview has correct structure", () => {
    const preview = buildRuntimeWorkspaceInputPreview("interactive");

    expect(preview.runtimePattern).toBe("interactive");
    expect(preview.title).toBeTruthy();
    expect(preview.fields.length).toBeGreaterThan(0);
    expect(preview.notice).toBeTruthy();
  });

  it("unsupported preview has correct structure", () => {
    const preview = buildRuntimeWorkspaceInputPreview("unsupported");

    expect(preview.runtimePattern).toBe("unsupported");
    expect(preview.title).toBeTruthy();
    expect(preview.fields.length).toBeGreaterThan(0);
    expect(preview.notice).toBeTruthy();
  });

  it("unknown pattern falls back to unsupported", () => {
    const preview = buildRuntimeWorkspaceInputPreview("nonexistent_pattern");

    // Falls back to unsupported
    expect(preview.fields).toHaveLength(1);
    expect(preview.fields[0].label).toBe("输入面板");
  });
});

// ── 8. Previews include badge and notice ────────────────────────────────

describe("Previews include badge and notice", () => {
  it("all previews have badge in notice", () => {
    const badge = getInputPreviewBadge();
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);

      expect(preview.notice).toContain(badge);
    }
  });

  it("all previews have Chinese titles", () => {
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);

      expect(preview.title.length).toBeGreaterThan(0);
      expect(preview.title).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("all previews have Chinese field labels", () => {
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);

      for (const field of preview.fields) {
        expect(field.label).toMatch(/[\u4e00-\u9fff]/);
      }
    }
  });

  it("all previews have Chinese placeholders", () => {
    const patterns = ["new_output", "ai_workflow", "inspection", "read_only", "interactive", "unsupported"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);

      for (const field of preview.fields) {
        if (field.placeholder) {
          expect(field.placeholder).toMatch(/[\u4e00-\u9fff]/);
        }
      }
    }
  });
});

// ── 9. Determinism ─────────────────────────────────────────────────────────

describe("Determinism: identical input → identical output", () => {
  it("produces identical preview for same pattern", () => {
    const preview1 = buildRuntimeWorkspaceInputPreview("new_output");
    const preview2 = buildRuntimeWorkspaceInputPreview("new_output");

    expect(preview1).toEqual(preview2);
  });

  it("produces different previews for different patterns", () => {
    const preview1 = buildRuntimeWorkspaceInputPreview("new_output");
    const preview2 = buildRuntimeWorkspaceInputPreview("inspection");

    expect(preview1.title).not.toBe(preview2.title);
    expect(preview1.fields.length).not.toBe(preview2.fields.length);
  });
});

// ── 10. Validation tests ─────────────────────────────────────────────────

describe("validateRuntimeWorkspaceInputPreview", () => {
  it("validates a correct preview as valid", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates ai_workflow preview as valid", () => {
    const preview = buildRuntimeWorkspaceInputPreview("ai_workflow");

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates inspection preview as valid", () => {
    const preview = buildRuntimeWorkspaceInputPreview("inspection");

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates read_only preview as valid", () => {
    const preview = buildRuntimeWorkspaceInputPreview("read_only");

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates interactive preview as valid", () => {
    const preview = buildRuntimeWorkspaceInputPreview("interactive");

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates unsupported preview as valid", () => {
    const preview = buildRuntimeWorkspaceInputPreview("unsupported");

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("rejects preview with missing runtimePattern", () => {
    const preview: RuntimeWorkspaceInputPreview = {
      runtimePattern: "",
      title: "Test",
      fields: [{ label: "Test", type: "text", disabled: true }],
      notice: "仅界面预览，不会读取文件、不会生成文件、不会执行任务。",
    };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("runtimePattern"))).toBe(true);
  });

  it("rejects preview with missing title", () => {
    const preview: RuntimeWorkspaceInputPreview = {
      runtimePattern: "new_output",
      title: "",
      fields: [{ label: "Test", type: "text", disabled: true }],
      notice: "仅界面预览，不会读取文件、不会生成文件、不会执行任务。",
    };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("title"))).toBe(true);
  });

  it("rejects preview with missing fields", () => {
    const preview: RuntimeWorkspaceInputPreview = {
      runtimePattern: "new_output",
      title: "Test",
      fields: [],
      notice: "仅界面预览，不会读取文件、不会生成文件、不会执行任务。",
    };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("fields"))).toBe(true);
  });

  it("rejects preview with missing notice", () => {
    const preview: RuntimeWorkspaceInputPreview = {
      runtimePattern: "new_output",
      title: "Test",
      fields: [{ label: "Test", type: "text", disabled: true }],
      notice: "",
    };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("notice"))).toBe(true);
  });

  it("rejects preview with enabled field", () => {
    const preview: RuntimeWorkspaceInputPreview = {
      runtimePattern: "new_output",
      title: "Test",
      fields: [
        { label: "Enabled Field", type: "text", disabled: false as any },
        { label: "Disabled Field", type: "text", disabled: true },
      ],
      notice: "仅界面预览，不会读取文件、不会生成文件、不会执行任务。",
    };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("disabled"))).toBe(true);
  });

  it("rejects preview with invalid field type", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");
    (preview.fields[0] as any).type = "button";

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("type"))).toBe(true);
  });

  it("rejects preview with empty field label", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output");
    (preview.fields[0] as any).label = "";

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("label"))).toBe(true);
  });

  it("rejects preview with executable fields", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output") as any;

    preview.script = "console.log('evil')";
    preview.code = "malicious";
    preview.execute = true;

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("script"))).toBe(true);
    expect(result.issues.some((i) => i.includes("code"))).toBe(true);
    expect(result.issues.some((i) => i.includes("execute"))).toBe(true);
  });

  it("rejects preview with filePicker field", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output") as any;

    preview.filePicker = { open: true };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("filePicker"))).toBe(true);
  });

  it("rejects preview without non-execution disclaimer in notice", () => {
    const preview: RuntimeWorkspaceInputPreview = {
      runtimePattern: "new_output",
      title: "Test",
      fields: [{ label: "Test", type: "text", disabled: true }],
      notice: "缺少免责声明",
    };

    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("notice must contain"))).toBe(true);
  });
});

// ── 11. Never executes invariant ────────────────────────────────────────────

describe("Never executes: invariant enforcement", () => {
  it("no literal executable key names in preview", () => {
    const patterns = ["new_output", "ai_workflow", "inspection"];

    const executableKeys = ["script", "code", "handler", "callback", "execute", "spawn", "subprocess", "child_process"];

    for (const pattern of patterns) {
      const preview = buildRuntimeWorkspaceInputPreview(pattern);

      for (const key of executableKeys) {
        expect(Object.prototype.hasOwnProperty.call(preview, key)).toBe(false);
      }
      expect(Object.prototype.hasOwnProperty.call(preview, "run")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(preview, "shell")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(preview, "process")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(preview, "filePicker")).toBe(false);
    }
  });

  it("validation rejects previews with execute field", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output") as any;

    preview.execute = "rm -rf /";
    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
  });

  it("validation rejects previews with filePicker field", () => {
    const preview = buildRuntimeWorkspaceInputPreview("new_output") as any;

    preview.filePicker = true;
    const result = validateRuntimeWorkspaceInputPreview(preview);
    expect(result.valid).toBe(false);
  });
});