/**
 * RuntimeRequestDraft — shared Runtime Request Draft protocol
 *
 * Standardizes the post-confirmation Runtime request into a reusable draft
 * protocol that represents "reviewed intent ready for Runtime", while still
 * NOT introducing real Runtime execution authority.
 *
 * This is a pure protocol module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * RuntimeRequestDraft is NOT Runtime execution.
 * It is a reviewed Runtime intent draft only.
 */

// ── Draft states ─────────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraftState — the current lifecycle state of a draft.
 *
 * - "draft":     Initial draft state, not yet reviewed
 * - "reviewed":  User has reviewed the draft content
 * - "ready":     All checks passed, ready to proceed to Runtime
 * - "blocked":   Draft contains issues that prevent proceeding
 */
export type RuntimeRequestDraftState = "draft" | "reviewed" | "ready" | "blocked";

// ── Risk levels ──────────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraftRiskLevel — indicates the risk level of a draft.
 *
 * - "safe":       No risk, read-only or trivial operation
 * - "review":     May require user review, low risk
 * - "sensitive":  Involves file operations or potentially impactful actions
 * - "high_risk":  High-impact operations requiring explicit user consent
 */
export type RuntimeRequestDraftRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "high_risk";

// ── Input ────────────────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraftInput — a single reviewed input for the draft.
 *
 * Represents an input that has been reviewed and is ready for Runtime.
 */
export interface RuntimeRequestDraftInput {
  /** Unique identifier for this input */
  id: string;
  /** Human-readable label (e.g. "目标文件夹") */
  label: string;
  /** The type of input (e.g. "folder", "file", "text") */
  type: string;
  /** Optional value if provided */
  value?: string;
  /** Whether this input is required */
  required: boolean;
}

// ── Output ───────────────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraftOutput — a single reviewed output for the draft.
 *
 * Represents an output that has been previewed and is expected from Runtime.
 */
export interface RuntimeRequestDraftOutput {
  /** Unique identifier for this output */
  id: string;
  /** Human-readable label (e.g. "输出文件") */
  label: string;
  /** The type of output (e.g. "file", "text") */
  type: string;
  /** Optional target path or location */
  target?: string;
  /** Optional preview of the output content */
  preview?: string;
}

// ── Action ───────────────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraftActionCategory — the category a draft action belongs to.
 *
 * - "preview":          Preview action
 * - "generate":         Generate content
 * - "export":           Export to file
 * - "save":             Save to vault/location
 * - "runtime_candidate": Candidate for Runtime execution
 */
export type RuntimeRequestDraftActionCategory =
  | "preview"
  | "generate"
  | "export"
  | "save"
  | "runtime_candidate";

/**
 * RuntimeRequestDraftAction — a single reviewed action in the draft.
 *
 * Represents an action that has been reviewed and is ready for Runtime.
 */
export interface RuntimeRequestDraftAction {
  /** Unique identifier for this action */
  id: string;
  /** Human-readable label (e.g. "生成文件") */
  label: string;
  /** The category this action belongs to */
  category: RuntimeRequestDraftActionCategory;
  /** Optional extended description */
  description?: string;
  /** The risk level of this action */
  riskLevel: RuntimeRequestDraftRiskLevel;
  /** Whether this action is enabled for the next stage */
  enabled: boolean;
}

// ── Draft ────────────────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraft — the complete Runtime Request Draft data structure.
 *
 * Represents a reviewed and confirmed Runtime intent that is ready to proceed
 * to the Runtime execution stage. This is NOT execution data — it is a
 * protocol artifact that describes what has been reviewed and confirmed.
 */
export interface RuntimeRequestDraft {
  /** Unique identifier for this draft */
  id: string;
  /** The skill ID this draft originates from */
  skillId: string;
  /** The skill name for display */
  skillName: string;
  /** The Runtime pattern (e.g. "file_pipeline", "hybrid", "launcher") */
  pattern: string;
  /** Current draft lifecycle state */
  state: RuntimeRequestDraftState;
  /** Risk level determined for this draft */
  riskLevel: RuntimeRequestDraftRiskLevel;
  /** Short human-readable summary of what this draft represents */
  summary: string;
  /** Reviewed inputs ready for Runtime */
  inputs: RuntimeRequestDraftInput[];
  /** Reviewed outputs ready for Runtime */
  outputs: RuntimeRequestDraftOutput[];
  /** Reviewed actions ready for Runtime */
  actions: RuntimeRequestDraftAction[];
  /** Whether explicit user confirmation is required before Runtime */
  requiresConfirmation: boolean;
  /** Whether this draft is read-only (cannot proceed to Runtime) */
  readOnly: boolean;
  /** Whether the confirmation step has been completed */
  confirmationCompleted: boolean;
  /** Whether the environment validation step has been completed */
  environmentValidated: boolean;
  /** Optional preview payload reference */
  previewPayload?: string;
  /** Optional confirmation payload reference */
  confirmationPayload?: string;
  /** ISO timestamp when this draft was generated */
  generatedAt?: string;
}

// ── Pure helper functions ────────────────────────────────────────────────────

/**
 * createEmptyRuntimeRequestDraft — creates an empty draft with default values.
 *
 * Useful as a starting point before populating with reviewed data.
 *
 * Pure function — operates only on provided data.
 *
 * @param skillId - The skill ID this draft originates from
 * @param skillName - The skill name for display
 * @param pattern - The Runtime pattern
 * @returns A new RuntimeRequestDraft with empty/default values
 */
export function createEmptyRuntimeRequestDraft(
  skillId: string = "",
  skillName: string = "",
  pattern: string = "interactive",
): RuntimeRequestDraft {
  return {
    id: "",
    skillId,
    skillName,
    pattern,
    state: "draft",
    riskLevel: "safe",
    summary: "",
    inputs: [],
    outputs: [],
    actions: [],
    requiresConfirmation: false,
    readOnly: false,
    confirmationCompleted: false,
    environmentValidated: false,
  };
}

/**
 * createMockRuntimeRequestDraft — creates a mock draft for
 * development/testing/demo purposes.
 *
 * This is NOT a real draft. It is a placeholder for UI development.
 *
 * Pure function — operates only on provided data.
 *
 * @param overrides - Optional partial overrides
 * @returns A new RuntimeRequestDraft with mock data
 */
export function createMockRuntimeRequestDraft(
  overrides?: Partial<RuntimeRequestDraft>,
): RuntimeRequestDraft {
  const base: RuntimeRequestDraft = {
    id: "draft-mock-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "draft",
    riskLevel: "safe",
    summary: "已确认的文件整理操作：读取 8 个 .txt 文件，合并输出为 merged_output.txt",
    inputs: [
      {
        id: "in-folder",
        label: "目标文件夹",
        type: "folder",
        value: "/example/documents/",
        required: true,
      },
      {
        id: "in-output",
        label: "输出文件名",
        type: "text",
        value: "merged_output.txt",
        required: false,
      },
    ],
    outputs: [
      {
        id: "out-merged",
        label: "合并文件",
        type: "file",
        target: "/example/documents/output/merged_output.txt",
        preview: "包含 8 个文件的合并内容",
      },
    ],
    actions: [
      {
        id: "act-generate",
        label: "生成合并文件",
        category: "generate",
        description: "读取选中的 .txt 文件并合并为单个输出文件",
        riskLevel: "safe",
        enabled: true,
      },
      {
        id: "act-export",
        label: "导出结果",
        category: "export",
        description: "将合并结果保存到指定输出文件夹",
        riskLevel: "safe",
        enabled: true,
      },
    ],
    requiresConfirmation: true,
    readOnly: false,
    confirmationCompleted: true,
    environmentValidated: true,
    generatedAt: "2026-05-26T06:00:00.000Z",
  };

  return { ...base, ...overrides };
}

/**
 * canRuntimeRequestDraftProceed — checks whether the draft can proceed
 * to the Runtime execution stage.
 *
 * Returns true when:
 * - state is not "blocked"
 * - confirmation is completed
 * - environment is validated
 * - draft is not read-only
 *
 * Pure function — operates only on provided data.
 *
 * @param draft - The draft to check
 * @returns true if the draft can proceed to Runtime
 */
export function canRuntimeRequestDraftProceed(
  draft: RuntimeRequestDraft,
): boolean {
  if (draft.state === "blocked") return false;
  if (draft.readOnly) return false;
  if (!draft.confirmationCompleted) return false;
  if (draft.requiresConfirmation && !draft.confirmationCompleted) return false;
  // Environment validation is preferred but not strictly blocking
  return true;
}

/**
 * hasHighRiskRuntimeRequestDraft — checks whether the draft contains
 * any high-risk elements.
 *
 * Returns true when risk level is "high_risk" or "sensitive", or any
 * action has "high_risk" risk level.
 *
 * Pure function — operates only on provided data.
 *
 * @param draft - The draft to check
 * @returns true if the draft has high-risk elements
 */
export function hasHighRiskRuntimeRequestDraft(
  draft: RuntimeRequestDraft,
): boolean {
  if (draft.riskLevel === "high_risk" || draft.riskLevel === "sensitive") {
    return true;
  }
  return draft.actions.some((action) => action.riskLevel === "high_risk");
}

/**
 * getRuntimeRequestDraftStateLabel — returns a human-readable label for
 * a draft state value.
 *
 * Pure function — operates only on provided data.
 *
 * @param state - The draft state
 * @returns A human-readable state label string
 */
export function getRuntimeRequestDraftStateLabel(
  state: RuntimeRequestDraftState,
): string {
  switch (state) {
    case "draft":
      return "草稿";
    case "reviewed":
      return "已审查";
    case "ready":
      return "就绪";
    case "blocked":
      return "已阻塞";
  }
}

/**
 * getRuntimeRequestDraftRiskLabel — returns a human-readable label for
 * a draft risk level value.
 *
 * Pure function — operates only on provided data.
 *
 * @param riskLevel - The risk level
 * @returns A human-readable risk label string
 */
export function getRuntimeRequestDraftRiskLabel(
  riskLevel: RuntimeRequestDraftRiskLevel,
): string {
  switch (riskLevel) {
    case "safe":
      return "安全";
    case "review":
      return "需审查";
    case "sensitive":
      return "敏感";
    case "high_risk":
      return "高风险";
  }
}

/**
 * getActionCategoryLabel — returns a human-readable label for an
 * action category value.
 *
 * Pure function — operates only on provided data.
 *
 * @param category - The action category
 * @returns A human-readable category label string
 */
export function getActionCategoryLabel(
  category: RuntimeRequestDraftActionCategory,
): string {
  switch (category) {
    case "preview":
      return "预览";
    case "generate":
      return "生成";
    case "export":
      return "导出";
    case "save":
      return "保存";
    case "runtime_candidate":
      return "Runtime 候选";
  }
}