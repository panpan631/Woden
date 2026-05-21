export interface SlashCommand {
  id: string;
  label: string;
  description: string;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  { id: "clear", label: "/clear", description: "清空当前对话" },
  { id: "save", label: "/save", description: "保存对话到知识库" },
  { id: "export", label: "/export", description: "导出对话" },
  { id: "analyze", label: "/analyze", description: "分析选中内容" },
];

/**
 * Filter slash commands by label containing the query.
 * Case insensitive.
 */
export function filterSlashCommands(query: string): SlashCommand[] {
  if (!query) return SLASH_COMMANDS;
  const lower = query.toLowerCase();
  return SLASH_COMMANDS.filter((cmd) =>
    cmd.label.toLowerCase().includes(lower)
  );
}