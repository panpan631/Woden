/**
 * SkillDraft → Runtime Mapping v0.1
 *
 * Converts a confirmed SkillDraft into a reviewable RuntimeMappingPlan.
 * This is a pure mapping module — no execution, no IPC, no side effects.
 *
 * ===== BOUNDARIES =====
 * - Main = sole execution authority
 * - Renderer = zero execution authority
 * - AI = zero execution authority
 * - RuntimeMappingPlan is a REVIEWABLE PLAN, NOT executable code
 * - No generated scripts, no IPC shell commands, no dependency install
 *
 * Ownership: shared/
 * No execution, no IPC to runtime, no script generation.
 */

import type { SkillDraft } from "./skillDraft";

// ── Types ────────────────────────────────────────────────────────────────────

export type RuntimePattern =
  | "read_only"
  | "new_output"
  | "interactive"
  | "inspection"
  | "ai_workflow"
  | "unsupported";

export type NextStep = "ready_for_workspace" | "needs_more_info" | "unsupported";

export interface RuntimeMappingPlan {
  /** ID of the source SkillDraft this plan was derived from. */
  draftId: string;
  /** Human-readable skill name from the draft. */
  skillName: string;
  /**
   * Runtime execution pattern:
   * - read_only:   viewing/previewing files, no mutations
   * - new_output:  creates new files (conversions, exports)
   * - interactive: user interactive flow
   * - inspection:  environment check / detection
   * - ai_workflow: requires AI provider (summaries, analysis)
   * - unsupported: cannot be mapped to any supported pattern
   */
  runtimePattern: RuntimePattern;
  /** Type of capability (from draft or classification). */
  capabilityType: string;
  /** Risk type (from draft). */
  riskType: string;
  /** What inputs the runtime workspace needs. */
  requiredInputs: string[];
  /** What outputs the runtime workspace produces. */
  expectedOutputs: string[];
  /** External environment/services needed. */
  requiredEnvironment: string[];
  /** Permissions the runtime workspace requires. */
  requiredPermissions: string[];
  /** Actions the runtime workspace is allowed to perform. */
  allowedActions: string[];
  /** Actions the runtime workspace is explicitly forbidden from performing. */
  forbiddenActions: string[];
  /** Information still needed before creating a runtime workspace. */
  missingInfo: string[];
  /** Whether a runtime workspace can be created based on current info. */
  canCreateRuntimeWorkspace: boolean;
  /** Recommended next step. */
  nextStep: NextStep;
  /** Chinese user-facing summary for display in the UI. */
  userFacingSummary: string;
}

export interface RuntimeMappingValidationResult {
  valid: boolean;
  issues: string[];
}

// ── Valid RuntimePattern values ──────────────────────────────────────────────

const VALID_RUNTIME_PATTERNS: ReadonlySet<string> = new Set<RuntimePattern>([
  "read_only",
  "new_output",
  "interactive",
  "inspection",
  "ai_workflow",
  "unsupported",
]);

const VALID_NEXT_STEPS: ReadonlySet<string> = new Set<NextStep>([
  "ready_for_workspace",
  "needs_more_info",
  "unsupported",
]);

// ── Deterministic mapping rules v0 ──────────────────────────────────────────

// Keyword matching for runtime pattern detection
const NEW_OUTPUT_KEYWORDS = ["convert", "转换", "export", "导出", "转", "生成", "create", "markdown", "word", "pdf", "docx", "format", "格式"];
const SUMMARY_KEYWORDS = ["summarize", "summary", "总结", "摘要", "meeting", "会议", "会议纪要", "销售总结", "sales"];
const INSPECTION_KEYWORDS = ["check", "检测", "check", "version", "版本", "environment", "环境检测", "python", "node", "git", "ffmpeg", "installed", "是否安装"];
const ANALYSIS_KEYWORDS = ["analyze", "analysis", "分析", "csv", "excel", "表格", "data", "统计", "analyse"];
const INSTALL_KEYWORDS = ["install", "安装", "setup", "设置环境"];
const DELETE_KEYWORDS = ["delete", "删除", "remove", "移除", "清除", "malware"];
const VAGUE_KEYWORDS = ["搞一下", "处理一下", "看看", "弄一下"];

/**
 * Map a SkillDraft to a RuntimeMappingPlan using deterministic rules.
 *
 * @param draft - A confirmed SkillDraft (from SkillDraft creation flow).
 * @returns A RuntimeMappingPlan that describes what the runtime workspace should do.
 * @throws If draft is null or undefined.
 */
export function mapSkillDraftToRuntimePlan(draft: SkillDraft): RuntimeMappingPlan {
  if (!draft) {
    throw new Error("draft is required");
  }

  const userGoal = (draft.sourceIntentUserGoal || "").toLowerCase();
  const skillName = draft.proposedSkillName || "";
  const capabilityType = draft.capabilityType || "";
  const riskType = draft.riskType || "";
  const draftMissingInfo = draft.missingInfo || [];

  // ── Check for unsupported first ──────────────────────────────────

  // Rejected or dangerous drafts
  if (draft.reviewStatus === "rejected" || riskType === "delete") {
    return buildMappingPlan({
      draftId: draft.id,
      skillName: draft.proposedSkillName || "Unknown",
      runtimePattern: "unsupported",
      capabilityType,
      riskType,
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: ["run_unreviewed_script", "install_dependency", "modify_system", "delete_files"],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "unsupported",
      userFacingSummary: "当前版本暂不支持将该草稿接入 Runtime。",
    });
  }

  // Completely vague / unclear intent
  if (
    VAGUE_KEYWORDS.some((kw) => userGoal.includes(kw)) ||
    draftMissingInfo.length > 0 ||
    capabilityType === "unknown"
  ) {
    return buildMappingPlan({
      draftId: draft.id,
      skillName,
      runtimePattern: "unsupported",
      capabilityType,
      riskType,
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: ["run_unreviewed_script", "install_dependency", "modify_system"],
      missingInfo: ["需求不够明确，无法生成 Runtime 方案"],
      canCreateRuntimeWorkspace: false,
      nextStep: "unsupported",
      userFacingSummary: "当前版本暂不支持将该草稿接入 Runtime。需求不够明确，请补充更多细节后重试。",
    });
  }

  // ── Rule 1: File format conversion (Markdown / Word / PDF / batch) ─
  // Matches: convert/export/转换 + file format keywords OR batch processing
  const isConversion = NEW_OUTPUT_KEYWORDS.some((kw) => userGoal.includes(kw)) &&
    (userGoal.includes("markdown") || userGoal.includes("word") || userGoal.includes("pdf") ||
     userGoal.includes("docx") || userGoal.includes("format") || userGoal.includes("格式"));

  // Batch processing (批量) is another form of new_output conversion even without explicit format
  const isBatchProcessing = userGoal.includes("批量") || userGoal.includes("batch");

  if ((isConversion && (capabilityType === "converter" || riskType === "new_output")) ||
      (isBatchProcessing && riskType === "new_output")) {
    const hasExplicitFileType = userGoal.includes("markdown") || userGoal.includes("word") ||
      userGoal.includes("pdf") || userGoal.includes("docx");
    const missingInfo: string[] = [];
    if (!hasExplicitFileType) {
      missingInfo.push("需要明确输入/输出文件格式");
    }
    return buildMappingPlan({
      draftId: draft.id,
      skillName,
      runtimePattern: "new_output",
      capabilityType,
      riskType,
      requiredInputs: ["input_file"],
      expectedOutputs: ["output_file"],
      requiredEnvironment: [],
      requiredPermissions: ["read_input_file", "write_new_output_file"],
      allowedActions: ["read_file", "create_file"],
      forbiddenActions: ["overwrite_original", "delete_files", "run_unreviewed_script"],
      missingInfo,
      canCreateRuntimeWorkspace: hasExplicitFileType,
      nextStep: hasExplicitFileType ? "ready_for_workspace" : "needs_more_info",
      userFacingSummary: hasExplicitFileType
        ? `将 ${skillName} 接入 Runtime 后，可以读取输入文件并生成新格式的文件。仅方案 / 不执行。`
        : `文件格式转换方案已生成，但需要明确输入/输出文件格式才能创建 Runtime 工作区。`,
    });
  }

  // ── Rule 2: Summary / Meeting / Sales → ai_workflow ──────────────
  const isSummary = SUMMARY_KEYWORDS.some((kw) => userGoal.includes(kw)) &&
    (capabilityType === "viewer" || capabilityType === "data_processing" || capabilityType === "ai_workflow");

  if (isSummary) {
    return buildMappingPlan({
      draftId: draft.id,
      skillName,
      runtimePattern: "ai_workflow",
      capabilityType,
      riskType,
      requiredInputs: ["text_or_audio_input"],
      expectedOutputs: ["summary_document"],
      requiredEnvironment: ["ai_provider"],
      requiredPermissions: ["read_input_content", "create_new_output"],
      allowedActions: ["read_content", "generate_summary"],
      forbiddenActions: ["modify_original", "auto_send_external_messages"],
      missingInfo: ["需要配置 AI 提供方"],
      canCreateRuntimeWorkspace: false,
      nextStep: "needs_more_info",
      userFacingSummary: "该 Skill 需要 AI 能力支持，配置 AI 提供方后可接入 Runtime。仅方案 / 不执行。",
    });
  }

  // ── Rule 3: Environment detection → inspection ──────────────────
  // Check if this is a "check if installed" query (inspection), not an actual install action.
  // Matchers like "是否安装" mean "is it installed?" not "install it".
  const hasExplicitInstallIntent = INSTALL_KEYWORDS.some((kw) => {
    if (kw === "安装" && userGoal.includes("是否安装")) return false; // "是否安装" = check, not install
    return userGoal.includes(kw);
  });
  const isEnvironmentCheck = INSPECTION_KEYWORDS.some((kw) => userGoal.includes(kw)) &&
    !hasExplicitInstallIntent;

  if (isEnvironmentCheck) {
    return buildMappingPlan({
      draftId: draft.id,
      skillName,
      runtimePattern: "inspection",
      capabilityType,
      riskType,
      requiredInputs: [],
      expectedOutputs: ["environment_report"],
      requiredEnvironment: [],
      requiredPermissions: ["read_environment_info"],
      allowedActions: ["read_environment_info"],
      forbiddenActions: ["install_dependencies", "modify_system_path", "run_unrestricted_shell"],
      missingInfo: [],
      canCreateRuntimeWorkspace: true,
      nextStep: "ready_for_workspace",
      userFacingSummary: `将 ${skillName} 接入 Runtime 后，可以检测当前环境中的工具版本信息。仅方案 / 不执行。`,
    });
  }

  // ── Rule 4: Data / Table analysis → ai_workflow ─────────────────
  const isDataAnalysis = ANALYSIS_KEYWORDS.some((kw) => userGoal.includes(kw)) &&
    (capabilityType === "data_processing" || capabilityType === "viewer");

  if (isDataAnalysis) {
    return buildMappingPlan({
      draftId: draft.id,
      skillName,
      runtimePattern: "ai_workflow",
      capabilityType,
      riskType,
      requiredInputs: ["table_or_csv_input"],
      expectedOutputs: ["analysis_report"],
      requiredEnvironment: ["ai_provider"],
      requiredPermissions: ["read_input_content", "create_new_output"],
      allowedActions: ["read_content", "generate_analysis"],
      forbiddenActions: ["modify_original", "delete_rows_without_confirmation"],
      missingInfo: ["需要配置 AI 提供方"],
      canCreateRuntimeWorkspace: false,
      nextStep: "needs_more_info",
      userFacingSummary: "该 Skill 需要 AI 能力进行数据分析，配置 AI 提供方后可接入 Runtime。仅方案 / 不执行。",
    });
  }

  // ── Fallback: unsupported ─────────────────────────────────────────
  return buildMappingPlan({
    draftId: draft.id,
    skillName,
    runtimePattern: "unsupported",
    capabilityType,
    riskType,
    requiredInputs: [],
    expectedOutputs: [],
    requiredEnvironment: [],
    requiredPermissions: [],
    allowedActions: [],
    forbiddenActions: ["run_unreviewed_script", "install_dependency", "modify_system"],
    missingInfo: ["当前能力类型暂不支持接入 Runtime"],
    canCreateRuntimeWorkspace: false,
    nextStep: "unsupported",
    userFacingSummary: "当前版本暂不支持将该草稿接入 Runtime。",
  });
}

// ── Internal: Build mapping plan with default safety guardrails ──────────────

interface BuildMappingPlanInput {
  draftId: string;
  skillName: string;
  runtimePattern: RuntimePattern;
  capabilityType: string;
  riskType: string;
  requiredInputs: string[];
  expectedOutputs: string[];
  requiredEnvironment: string[];
  requiredPermissions: string[];
  allowedActions: string[];
  forbiddenActions: string[];
  missingInfo: string[];
  canCreateRuntimeWorkspace: boolean;
  nextStep: NextStep;
  userFacingSummary: string;
}

function buildMappingPlan(input: BuildMappingPlanInput): RuntimeMappingPlan {
  // Enforce safety invariants: no install, no unrestricted shell in allowedActions
  const safetyGuardedAllowed = input.allowedActions.filter(
    (a) =>
      !a.toLowerCase().includes("install") &&
      !a.toLowerCase().includes("unrestricted_shell") &&
      !a.toLowerCase().includes("run_script") &&
      !a.toLowerCase().includes("shell_exec") &&
      !a.toLowerCase().includes("run_unrestricted"),
  );

  // Ensure certain critical forbidden actions are always present
  const safetyForbidden = new Set(input.forbiddenActions);
  safetyForbidden.add("run_unreviewed_script");
  safetyForbidden.add("install_dependency");

  // ── Consistency invariants ─────────────────────────────────────
  // These invariants ensure the plan is never in a mixed/contradictory state.
  // They are enforced AFTER all other processing to guarantee the output is always consistent.

  let { runtimePattern, nextStep, canCreateRuntimeWorkspace } = input;

  // Invariant 1: unsupported runtimePattern ↔ unsupported nextStep
  if (runtimePattern === "unsupported") {
    nextStep = "unsupported";
    canCreateRuntimeWorkspace = false;
  }

  // Invariant 2: unsupported nextStep → unsupported runtimePattern
  if (nextStep === "unsupported") {
    runtimePattern = "unsupported";
    canCreateRuntimeWorkspace = false;
  }

  // Invariant 3: ai_workflow must NOT have unsupported nextStep
  if (runtimePattern === "ai_workflow" && nextStep === "unsupported") {
    nextStep = "needs_more_info";
  }

  // Invariant 4: ai_workflow must have non-empty requiredInputs, expectedOutputs, allowedActions
  let requiredInputs = [...input.requiredInputs];
  let expectedOutputs = [...input.expectedOutputs];
  let allowedActions = [...safetyGuardedAllowed];

  if (runtimePattern === "ai_workflow") {
    if (requiredInputs.length === 0) {
      requiredInputs = ["text_or_audio_input"];
    }
    if (expectedOutputs.length === 0) {
      expectedOutputs = ["summary_document"];
    }
    if (allowedActions.length === 0) {
      allowedActions = ["read_input_content", "create_new_output"];
    }
  }

  // Invariant 5: new_output must have input_file, output_file, read_input_file, write_new_output_file
  if (runtimePattern === "new_output") {
    if (!requiredInputs.includes("input_file")) {
      requiredInputs = ["input_file", ...requiredInputs];
    }
    if (!expectedOutputs.includes("output_file")) {
      expectedOutputs = ["output_file", ...expectedOutputs];
    }
    if (!allowedActions.includes("read_file") && !allowedActions.includes("read_input_file")) {
      allowedActions = [...allowedActions, "read_input_file"];
    }
    if (!allowedActions.includes("create_file") && !allowedActions.includes("write_new_output_file")) {
      allowedActions = [...allowedActions, "write_new_output_file"];
    }
  }

  // Build requiredPermissions from allowedActions for consistency
  const requiredPermissions = [...input.requiredPermissions];
  for (const action of allowedActions) {
    if (action === "read_input_content" && !requiredPermissions.includes("read_input_content")) {
      requiredPermissions.push("read_input_content");
    }
    if (action === "create_new_output" && !requiredPermissions.includes("create_new_output")) {
      requiredPermissions.push("create_new_output");
    }
  }

  return {
    draftId: input.draftId,
    skillName: input.skillName,
    runtimePattern,
    capabilityType: input.capabilityType,
    riskType: input.riskType,
    requiredInputs,
    expectedOutputs,
    requiredEnvironment: [...input.requiredEnvironment],
    requiredPermissions,
    allowedActions,
    forbiddenActions: [...safetyForbidden].sort(),
    missingInfo: [...input.missingInfo],
    canCreateRuntimeWorkspace,
    nextStep,
    userFacingSummary: input.userFacingSummary,
  };
}

// ── Validation ───────────────────────────────────────────────────────────────

/**
 * Validates a RuntimeMappingPlan for structural correctness and safety invariants.
 *
 * @param plan - The RuntimeMappingPlan to validate.
 * @returns A validation result with any issues found.
 */
export function validateRuntimeMappingPlan(plan: RuntimeMappingPlan): RuntimeMappingValidationResult {
  const issues: string[] = [];

  // ── Structural validation ────────────────────────────────────────

  if (!plan.draftId) {
    issues.push("draftId is required");
  }

  if (!plan.skillName) {
    issues.push("skillName is required");
  }

  if (!VALID_RUNTIME_PATTERNS.has(plan.runtimePattern)) {
    issues.push(
      `runtimePattern must be one of: ${[...VALID_RUNTIME_PATTERNS].join(", ")}, got "${plan.runtimePattern}"`,
    );
  }

  if (!VALID_NEXT_STEPS.has(plan.nextStep)) {
    issues.push(
      `nextStep must be one of: ${[...VALID_NEXT_STEPS].join(", ")}, got "${plan.nextStep}"`,
    );
  }

  // ── Consistency validation ───────────────────────────────────────

  if (plan.nextStep === "ready_for_workspace" && !plan.canCreateRuntimeWorkspace) {
    issues.push("ready_for_workspace nextStep requires canCreateRuntimeWorkspace = true");
  }

  if (plan.nextStep === "unsupported" && plan.canCreateRuntimeWorkspace) {
    issues.push("unsupported pattern must have canCreateRuntimeWorkspace = false");
  }

  if (plan.nextStep === "needs_more_info" && plan.missingInfo.length === 0) {
    issues.push("needs_more_info nextStep requires at least one missingInfo item");
  }

  // ── RuntimePattern / NextStep consistency invariants ────────────

  // Invariant: unsupported runtimePattern ↔ unsupported nextStep (bidirectional)
  if (plan.runtimePattern === "unsupported" && plan.nextStep !== "unsupported") {
    issues.push(
      `unsupported runtimePattern requires unsupported nextStep, got "${plan.nextStep}"`,
    );
  }
  if (plan.nextStep === "unsupported" && plan.runtimePattern !== "unsupported") {
    issues.push(
      `unsupported nextStep requires unsupported runtimePattern, got "${plan.runtimePattern}"`,
    );
  }

  // Invariant: ai_workflow must NOT have unsupported nextStep
  if (plan.runtimePattern === "ai_workflow" && plan.nextStep === "unsupported") {
    issues.push("ai_workflow runtimePattern must not have unsupported nextStep");
  }

  // Invariant: ai_workflow must have non-empty requiredInputs
  if (plan.runtimePattern === "ai_workflow" && plan.requiredInputs.length === 0) {
    issues.push("ai_workflow runtimePattern requires at least one requiredInput");
  }

  // Invariant: ai_workflow must have non-empty expectedOutputs
  if (plan.runtimePattern === "ai_workflow" && plan.expectedOutputs.length === 0) {
    issues.push("ai_workflow runtimePattern requires at least one expectedOutput");
  }

  // Invariant: ai_workflow must have non-empty allowedActions
  if (plan.runtimePattern === "ai_workflow" && plan.allowedActions.length === 0) {
    issues.push("ai_workflow runtimePattern requires at least one allowedAction");
  }

  // Invariant: new_output must have input_file in requiredInputs
  if (plan.runtimePattern === "new_output" && !plan.requiredInputs.includes("input_file")) {
    issues.push("new_output runtimePattern requires input_file in requiredInputs");
  }

  // Invariant: new_output must have output_file in expectedOutputs
  if (plan.runtimePattern === "new_output" && !plan.expectedOutputs.includes("output_file")) {
    issues.push("new_output runtimePattern requires output_file in expectedOutputs");
  }

  // ── Safety invariant validation ──────────────────────────────────

  const hasInstallAction = plan.allowedActions.some(
    (a) =>
      a.toLowerCase().includes("install") ||
      a.toLowerCase().includes("install_dependency"),
  );
  if (hasInstallAction) {
    issues.push("allowedActions must not include install actions");
  }

  const hasUnrestrictedShell = plan.allowedActions.some(
    (a) =>
      a.toLowerCase().includes("unrestricted_shell") ||
      a.toLowerCase().includes("run_unrestricted") ||
      a.toLowerCase().includes("shell_exec") ||
      a.toLowerCase().includes("run_script"),
  );
  if (hasUnrestrictedShell) {
    issues.push("allowedActions must not include unrestricted shell or script execution");
  }

  // ── Check no executable fields exist ─────────────────────────────
  const planAny = plan as unknown as Record<string, unknown>;
  if (planAny.script !== undefined) issues.push("plan must not contain script field");
  if (planAny.code !== undefined) issues.push("plan must not contain code field");
  if (planAny.handler !== undefined) issues.push("plan must not contain handler field");
  if (planAny.callback !== undefined) issues.push("plan must not contain callback field");
  if (planAny.run !== undefined) issues.push("plan must not contain run field");
  if (planAny.execute !== undefined) issues.push("plan must not contain execute field");
  if (planAny.shell !== undefined) issues.push("plan must not contain shell field");
  if (planAny.process !== undefined) issues.push("plan must not contain process field");

  return {
    valid: issues.length === 0,
    issues,
  };
}