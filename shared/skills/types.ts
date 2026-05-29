// ── Skill Category ────────────────────────────────────────────────────────────

export interface SkillCategory {
  id: string
  name: string
  isBuiltIn: boolean
  sortOrder: number
}

// ── Skill Definition ──────────────────────────────────────────────────────────

export interface SkillDefinition {
  id: string
  name: string
  description: string
  category: string
  version: string
  kind: 'built-in' | 'imported' | 'ai-generated'
  icon: string
  entryFile?: string
  /**
   * Runtime tools required by this Skill (e.g. "python", "pandoc", "node").
   * Populated from package metadata at import time.
   */
  requiredTools?: string[]
  /** UI flow pattern: interactive | file_pipeline | hybrid | launcher */
  runtimePattern?: string
  /** Official Controlled Runtime executor ID */
  runtimeExecutor?: "environment_check" | "markdown_to_word"
  /** Permissions the skill needs to operate */
  requiredPermissions?: string[]
}

// ── Skill Project ──────────────────────────────────────────────────────────────

export interface SkillProject {
  id: string
  skillId: string
  name: string
  data: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

// ── IPC Result types ───────────────────────────────────────────────────────────

export interface SkillListResult {
  skills: SkillDefinition[]
}

export interface SkillEntryPathResult {
  absolutePath: string
}

// ── Phase Skill-1: Skill Engine + Multi-tab ────────────────────────────────────

export interface SkillField {
  id: string
  label: string
  type: 'textarea' | 'text' | 'select'
  placeholder?: string
  required?: boolean
  promptVar: string
}

export interface SkillMode {
  id: string
  label: string
  fields: SkillField[]
  promptTemplate: string  // 使用 {{变量名}} 占位符
}

export interface SkillConfig {
  id: string
  name: string
  description: string
  category: string
  icon: string
  modes: SkillMode[]
  meta?: SkillMeta
}

// 预留 Skill Store 字段（Skill-5 使用，当前全部可选）
export interface SkillMeta {
  author?: string
  authorId?: string
  storeId?: string
  signature?: string
  publishedAt?: string
  downloads?: number
  price?: number
}

// ── Skill Tab (UI state for multi-tab) ─────────────────────────────────────────

export interface SkillTab {
  id: string
  skillId: string
  skillName: string
  skillIcon: string
  projectId: string | null  // null for skill list tab
  modeId: string
  label: string
}

// ── Skill Project DB (persisted) ──────────────────────────────────────────────

export interface SkillProjectRecord {
  id: string
  skillId: string
  tabLabel: string
  modeId: string
  formData: string  // JSON string
  /** Phase Skill-1.5: Overall AI analysis result (JSON string). */
  aiAnalysis: string | null
  /** Phase Skill-1.5: Last used timestamp. */
  lastUsedAt: string | null
  /** Phase Skill-1.5: Completion timestamp. */
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

// ── Form UI types (Phase Skill-2: SkillFormRenderer) ─────────────────────────

export interface FormField {
  id: string
  label: string
  type: 'text' | 'textarea' | 'select'
  placeholder?: string
  required?: boolean
}

export interface FormStep {
  id: string
  label: string
  icon: string
  fields: FormField[]
}

// ── Form data map ────────────────────────────────────────────────────────────

export type SkillFormData = Record<string, string>

// ── Phase Skill-Hub-v1: Input schema & prompt template ────────────────────────

export interface SkillInputField {
  id: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'file' | 'folder'
  placeholder?: string
  required?: boolean
  options?: string[]
}

export interface SkillInputSchema {
  fields: SkillInputField[]
}

export type SkillPromptTemplate = string | Record<string, string>

export interface SkillOutputSchema {
  format: 'markdown' | 'json'
  sections?: string[]
}

// ── Extended SkillDefinition for Skill-Hub registry ──────────────────────────

export interface HubSkillDefinition extends SkillDefinition {
  inputSchema?: SkillInputSchema
  promptTemplate?: SkillPromptTemplate
  outputSchema?: SkillOutputSchema
}

// ── Skill execution IPC types ────────────────────────────────────────────────

export interface SkillExecuteRequest {
  skillId: string
  formValues: Record<string, string>
  /** Phase Vault-Skill: IDs of Vault notes to inject as context */
  vaultNoteIds?: string[]
}

export interface SkillExecuteResult {
  content: string
  structured?: Record<string, unknown>
  error?: string
}

// ── Workspace save types ─────────────────────────────────────────────────────

export interface SkillWorkspaceSaveRequest {
  workspaceId: string
  skillId: string
  skillName: string
  result: SkillExecuteResult
}

// ── Environment Check v0 types ───────────────────────────────────────────────

export interface EnvironmentCheckToolResult {
  tool: string
  command: string
  status: 'installed' | 'missing' | 'error'
  version?: string
  note?: string
}

export interface EnvironmentCheckResult {
  items: EnvironmentCheckToolResult[]
  summary: string
  checkedAt: string
}

// ── Prompt Workflow Builder v0 types ─────────────────────────────────────────

export interface PromptWorkflowInput {
  systemPrompt: string
  userPrompt: string
  outputStyle: string
}

export interface PromptWorkflowResult {
  systemPrompt: string
  userPrompt: string
  outputStyle: string
  structuredPackage: {
    role: string
    content: string
  }[]
  finalCombinedPrompt: string
  reusableBlock: string
}

// ── Phase Required-Tools Detection ──────────────────────────────────────────

/**
 * Runtime status for a Skill.
 *
 * ready        = all requiredTools available locally
 * missing_tools = one or more requiredTools are missing
 * unwired      = imported but not yet connected/configured (no requiredTools field)
 * blocked      = validation/risk restriction blocks execution
 */
export type SkillRuntimeStatus =
  | "ready"
  | "missing_tools"
  | "unwired"
  | "blocked";

/**
 * Result of a required-tools check for a single Skill.
 */
export interface RequiredToolsCheckResult {
  ready: boolean
  missing: string[]
  available: string[]
  /**
   * Overall runtime status derived from the check.
   * "ready"              → all required tools present
   * "missing_tools"      → some required tools missing
   * "unwired" / "blocked"→ not determined by tool check alone
   */
  status: SkillRuntimeStatus
}

/**
 * Known tools that can be detected by the main process.
 */
export const KNOWN_TOOLS = ["python", "pandoc", "node"] as const;
export type KnownTool = typeof KNOWN_TOOLS[number];