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
