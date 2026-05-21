/**
 * Phase Vault-Skill Integration: Vault context formatting helpers.
 *
 * Keeps vault note formatting logic out of React components and the skill executor.
 */
import type { VaultItem } from "../types";

/**
 * Format a list of Vault notes for injection into a Skill prompt.
 * Produces a clearly labeled section that the AI can reference.
 */
export function formatVaultNotesForPrompt(notes: VaultItem[]): string {
  if (!notes.length) return "";

  const sections = notes.map((note, index) => {
    const number = index + 1;
    const title = note.title || "未命名笔记";
    const tags = note.tags.length > 0 ? note.tags.join(", ") : "无";
    const content = note.extractedText || "(空内容)";

    return `[Note ${number}]
Title: ${title}
Tags: ${tags}
Content:
${content}`;
  });

  return `[Knowledge Vault Context]
${sections.join("\n\n")}`;
}

/**
 * Create a Vault note from a Skill execution result.
 * Returns the data needed for VaultRepository.create().
 */
export function createVaultNoteFromSkillResult(params: {
  skillName: string;
  skillCategory: string;
  resultContent: string;
  inputSummary: string;
}): { title: string; type: "note"; pathOrUrl: string; tags: string[]; extractedText: string; sourcePath: undefined } {
  const now = new Date().toISOString();
  const title = `${params.skillName} — ${new Date(now).toLocaleString("zh-CN")}`;

  const content = [
    `# ${params.skillName} 执行结果`,
    "",
    "## 输入摘要",
    params.inputSummary,
    "",
    "## 生成结果",
    params.resultContent,
  ].join("\n");

  return {
    title,
    type: "note" as const,
    pathOrUrl: "",
    tags: [params.skillCategory, "skill-result"],
    extractedText: content,
    sourcePath: undefined,
  };
}