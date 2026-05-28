/**
 * Shared types for Runtime Launch v0.
 *
 * These types describe the pre-flight launch panel data.
 * No execution authority — renderer-only preview.
 */

/**
 * Input field info for the launch panel preview.
 */
export interface LaunchInputField {
  label: string;
  type: string;
  required: boolean;
}

/**
 * Output behavior info for the launch panel preview.
 */
export interface LaunchOutputInfo {
  description: string;
  format: string;
}

/**
 * Launch panel data — what the user sees before confirming.
 * All fields are optional because not all Skills provide full metadata.
 */
export interface LaunchPanelData {
  /** Skill display name */
  name: string;
  /** What this Skill will do */
  description: string;
  /** Required runtime tools (e.g. Python, Node) */
  requiredTools: string[];
  /** Required permissions (e.g. read files, write files) */
  requiredPermissions: string[];
  /** Actions that are explicitly forbidden */
  forbiddenActions: string[];
  /** Input fields preview (if available) */
  inputFields?: LaunchInputField[];
  /** Output behavior (if available) */
  outputInfo?: LaunchOutputInfo;
}

/**
 * Derive LaunchPanelData from a SkillDefinition for preview.
 * Pure function — no I/O, no IPC.
 */
export function deriveLaunchPanelData(skill: {
  name: string;
  description: string;
  requiredTools?: string[];
  inputSchema?: { fields?: { label: string; type: string; required?: boolean }[] };
  outputSchema?: { format?: string; description?: string };
}): LaunchPanelData {
  const data: LaunchPanelData = {
    name: skill.name,
    description: skill.description || "暂未提供详细说明",
    requiredTools: skill.requiredTools ?? [],
    requiredPermissions: ["读取用户指定的文件（仅 Skill 所需）"],
    forbiddenActions: [
      "不会自动安装任何软件或依赖",
      "不会修改系统设置",
      "不会访问未授权的文件或数据",
      "不会执行网络请求（除非 Skill 明确声明）",
    ],
  };

  if (skill.inputSchema?.fields && skill.inputSchema.fields.length > 0) {
    data.inputFields = skill.inputSchema.fields.map((f) => ({
      label: f.label,
      type: f.type,
      required: f.required ?? false,
    }));
  }

  if (skill.outputSchema) {
    data.outputInfo = {
      description: skill.outputSchema.description ?? "生成结构化的输出内容",
      format: skill.outputSchema.format ?? "markdown",
    };
  }

  return data;
}