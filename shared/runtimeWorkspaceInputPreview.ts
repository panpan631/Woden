/**
 * Runtime Workspace Input Preview v0
 *
 * Preview-only input panel model derived from RuntimePattern.
 *
 * This is a NON-executing module:
 * - NO file reading
 * - NO file writing
 * - NO file picker opening
 * - NO subprocess creation
 * - NO IPC calls
 * - NO dependency installation
 *
 * Purpose:
 * Turn preview-only technical tokens (input_file, output_file, etc.)
 * into a user-facing Runtime Workspace input skeleton that shows
 * what controls the future workspace would provide.
 *
 * Ownership: shared/
 * No execution, no IPC to runtime, no script generation.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type InputFieldType = "file" | "text" | "folder" | "select" | "checkbox" | "textarea";

export interface InputField {
  /** Human-readable label for the input control (Chinese). */
  label: string;
  /** The type of input control to render. */
  type: InputFieldType;
  /** Placeholder text shown when the control is empty. */
  placeholder?: string;
  /**
   * Always true — all input panel preview controls are disabled/preview-only.
   * They are NOT interactive. They exist only to show the user what will be available.
   */
  disabled: true;
}

export interface RuntimeWorkspaceInputPreview {
  /**
   * The runtime execution pattern this input panel is for.
   * Determines which fields are shown.
   */
  runtimePattern: string;
  /** Display title for the input panel section. */
  title: string;
  /** Preview-only input fields. All disabled. */
  fields: InputField[];
  /** User-facing notice explaining this is preview-only. */
  notice: string;
}

// ── Standard notices ─────────────────────────────────────────────────────────

const BADGE = "输入面板预览 / 不执行";

const DEFAULT_NOTICE =
  "当前只是未来 Runtime 工作区的输入界面预览，不会读取文件、不会生成文件、不会执行任务。";

// ── Field definitions per pattern ────────────────────────────────────────────

/**
 * Get the input panel preview fields for a new_output (file conversion) pattern.
 *
 * Shows disabled preview controls for:
 * - File selection input
 * - Output file name
 * - Output folder
 * - Output format
 * - Pre-execution confirmation
 */
function getNewOutputFields(): InputField[] {
  return [
    {
      label: "选择输入文件",
      type: "file",
      placeholder: "点击选择要转换的文件（预览中不可用）",
      disabled: true,
    },
    {
      label: "输出文件名",
      type: "text",
      placeholder: "例如：output.docx",
      disabled: true,
    },
    {
      label: "输出文件夹",
      type: "folder",
      placeholder: "选择输出位置（预览中不可用）",
      disabled: true,
    },
    {
      label: "输出格式",
      type: "select",
      placeholder: "请选择输出格式",
      disabled: true,
    },
    {
      label: "执行前确认",
      type: "checkbox",
      disabled: true,
    },
  ];
}

/**
 * Get the input panel preview fields for an ai_workflow pattern.
 *
 * Shows disabled preview controls for:
 * - Input content / file upload
 * - Output document name
 * - Output format
 * - AI provider selection
 * - Pre-execution confirmation
 */
function getAiWorkflowFields(): InputField[] {
  return [
    {
      label: "输入内容 / 上传文件",
      type: "textarea",
      placeholder: "输入文本内容或上传文件（预览中不可用）",
      disabled: true,
    },
    {
      label: "输出文档名称",
      type: "text",
      placeholder: "例如：summary.docx",
      disabled: true,
    },
    {
      label: "输出格式",
      type: "select",
      placeholder: "请选择输出格式",
      disabled: true,
    },
    {
      label: "AI 提供方",
      type: "select",
      placeholder: "请选择 AI 提供方",
      disabled: true,
    },
    {
      label: "执行前确认",
      type: "checkbox",
      disabled: true,
    },
  ];
}

/**
 * Get the input panel preview fields for an inspection pattern.
 *
 * Shows disabled preview controls for:
 * - Check scope
 * - Check tool selection
 * - Output report name
 * - Re-check toggle
 */
function getInspectionFields(): InputField[] {
  return [
    {
      label: "检查范围",
      type: "text",
      placeholder: "例如：Python、Node.js、Git 版本",
      disabled: true,
    },
    {
      label: "检查工具",
      type: "select",
      placeholder: "请选择要检查的工具",
      disabled: true,
    },
    {
      label: "输出报告名称",
      type: "text",
      placeholder: "例如：environment_report.md",
      disabled: true,
    },
    {
      label: "重新检查",
      type: "checkbox",
      disabled: true,
    },
  ];
}

/**
 * Get input panel preview fields for a read_only pattern.
 *
 * Shows minimal disabled preview controls:
 * - File/content selection
 * - Output preview
 */
function getReadOnlyFields(): InputField[] {
  return [
    {
      label: "选择要查看的文件",
      type: "file",
      placeholder: "点击选择文件（预览中不可用）",
      disabled: true,
    },
    {
      label: "预览内容",
      type: "textarea",
      placeholder: "文件内容将在此显示（预览中不可用）",
      disabled: true,
    },
  ];
}

/**
 * Get input panel preview fields for an interactive pattern.
 *
 * Shows disabled preview controls for:
 * - Step-by-step interaction
 * - User input
 * - Output collection
 */
function getInteractiveFields(): InputField[] {
  return [
    {
      label: "交互步骤说明",
      type: "textarea",
      placeholder: "交互流程将在执行时展开（预览中不可用）",
      disabled: true,
    },
    {
      label: "用户输入",
      type: "text",
      placeholder: "交互过程中的用户输入（预览中不可用）",
      disabled: true,
    },
    {
      label: "输出收集",
      type: "checkbox",
      disabled: true,
    },
  ];
}

/**
 * Get input panel preview fields for unsupported patterns.
 *
 * Shows a single disabled notice field indicating the pattern is unsupported.
 */
function getUnsupportedFields(): InputField[] {
  return [
    {
      label: "输入面板",
      type: "text",
      placeholder: "当前 Runtime 模式暂不支持输入面板（预览中不可用）",
      disabled: true,
    },
  ];
}

// ── Pattern-specific title prefixes ──────────────────────────────────────────

const PATTERN_TITLES: Record<string, string> = {
  new_output: "文件转换输入面板预览",
  ai_workflow: "AI 工作流输入面板预览",
  inspection: "环境检查输入面板预览",
  read_only: "只读查看输入面板预览",
  interactive: "交互式输入面板预览",
  unsupported: "暂不支持",
};

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Build an input panel preview for a given runtime pattern.
 *
 * This is a pure deterministic function:
 * - Same pattern → same fields
 * - No side effects
 * - No file system access
 * - No execution authority
 *
 * @param runtimePattern - The runtime execution pattern to preview inputs for.
 * @returns A RuntimeWorkspaceInputPreview describing what the input panel would look like.
 */
export function buildRuntimeWorkspaceInputPreview(
  runtimePattern: string,
): RuntimeWorkspaceInputPreview {
  const fields = getFieldsForPattern(runtimePattern);

  return {
    runtimePattern,
    title: `Runtime ${PATTERN_TITLES[runtimePattern] ?? "输入面板预览"}`,
    fields,
    notice: `${BADGE}：${DEFAULT_NOTICE}`,
  };
}

/**
 * Get the badge string used for input panel previews.
 * Can be used by the renderer to display the badge.
 */
export function getInputPreviewBadge(): string {
  return BADGE;
}

/**
 * Get the default notice text for input panel previews.
 * Can be used by the renderer to display the notice.
 */
export function getInputPreviewNotice(): string {
  return DEFAULT_NOTICE;
}

// ── Internal helpers ─────────────────────────────────────────────────────────

function getFieldsForPattern(runtimePattern: string): InputField[] {
  switch (runtimePattern) {
    case "new_output":
      return getNewOutputFields();
    case "ai_workflow":
      return getAiWorkflowFields();
    case "inspection":
      return getInspectionFields();
    case "read_only":
      return getReadOnlyFields();
    case "interactive":
      return getInteractiveFields();
    case "unsupported":
      return getUnsupportedFields();
    default:
      return getUnsupportedFields();
  }
}

// ── Validation ───────────────────────────────────────────────────────────────

export interface RuntimeWorkspaceInputPreviewValidationResult {
  valid: boolean;
  issues: string[];
}

/**
 * Validate a RuntimeWorkspaceInputPreview for structural correctness.
 *
 * @param preview - The input panel preview to validate.
 * @returns A validation result with any issues found.
 */
export function validateRuntimeWorkspaceInputPreview(
  preview: RuntimeWorkspaceInputPreview,
): RuntimeWorkspaceInputPreviewValidationResult {
  const issues: string[] = [];

  if (!preview.runtimePattern) {
    issues.push("runtimePattern is required");
  }

  if (!preview.title) {
    issues.push("title is required");
  }

  if (!preview.notice) {
    issues.push("notice is required");
  }

  if (preview.notice && !preview.notice.includes("不会读取文件")) {
    issues.push("notice must contain the non-execution disclaimer");
  }

  if (!preview.fields || preview.fields.length === 0) {
    issues.push("fields must have at least one field");
  } else {
    for (let i = 0; i < preview.fields.length; i++) {
      const field = preview.fields[i];

      if (!field.label) {
        issues.push(`fields[${i}].label is required`);
      }

      if (!field.type) {
        issues.push(`fields[${i}].type is required`);
      }

      const validTypes: InputFieldType[] = ["file", "text", "folder", "select", "checkbox", "textarea"];
      if (field.type && !validTypes.includes(field.type)) {
        issues.push(`fields[${i}].type must be one of: ${validTypes.join(", ")}`);
      }

      // All fields must be disabled
      if (field.disabled !== true) {
        issues.push(`fields[${i}].disabled must be true`);
      }
    }
  }

  // No executable fields
  const previewAny = preview as unknown as Record<string, unknown>;
  if (previewAny.script !== undefined) issues.push("preview must not contain script field");
  if (previewAny.code !== undefined) issues.push("preview must not contain code field");
  if (previewAny.handler !== undefined) issues.push("preview must not contain handler field");
  if (previewAny.callback !== undefined) issues.push("preview must not contain callback field");
  if (previewAny.run !== undefined) issues.push("preview must not contain run field");
  if (previewAny.execute !== undefined) issues.push("preview must not contain execute field");
  if (previewAny.shell !== undefined) issues.push("preview must not contain shell field");
  if (previewAny.process !== undefined) issues.push("preview must not contain process field");
  if (previewAny.filePicker !== undefined) issues.push("preview must not contain filePicker field");

  return {
    valid: issues.length === 0,
    issues,
  };
}