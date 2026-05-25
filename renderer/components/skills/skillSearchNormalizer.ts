import type { SkillDefinition } from "../../../shared/skills/types";

export interface SkillSearchDocument {
  skill: SkillDefinition;
  aliases: string[];
  tags: string[];
  fields: string[];
}

const typoCorrections: Array<[string, string]> = [
  ["pfd", "pdf"],
  ["wrod", "word"],
  ["改明", "改名"],
  ["改名字", "改名"],
];

const queryAliasMap: Record<string, string[]> = {
  "整理文件": ["文件夹整理", "整理文件夹"],
  "批量改名字": ["批量重命名", "pdf 批量重命名"],
  "批量改名": ["批量重命名", "pdf 批量重命名"],
  "改名": ["重命名", "批量重命名"],
  rename: ["重命名", "批量重命名", "pdf 批量重命名"],
  "word": ["word", "docx"],
  "markdown 转 word": ["markdown 转 word", "md 转 word", "docx"],
};

const skillMetadata: Record<string, { aliases: string[]; tags: string[] }> = {
  pm_thinking: {
    aliases: ["产品分析", "产品经理", "分析产品"],
    tags: ["产品", "分析", "规划"],
  },
  doc_export: {
    aliases: [
      "markdown 转 word",
      "md 转 word",
      "word 导出",
      "docx 导出",
      "pdf 批量重命名",
      "文件夹整理",
      "rename",
    ],
    tags: ["markdown", "word", "pdf", "重命名", "整理文件夹", "rename"],
  },
};

export function normalizeSearchText(value: string): string {
  let normalized = value
    .toLowerCase()
    .trim()
    .replace(/[（）()【】\[\]，,。.!！?？:：;；/\\|"'`~\-+_*]+/g, " ")
    .replace(/\s+/g, " ");

  for (const [from, to] of typoCorrections) {
    normalized = normalized.replaceAll(from, to);
  }

  return normalized;
}

export function expandSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];

  const expanded = new Set<string>([normalized]);

  for (const [key, values] of Object.entries(queryAliasMap)) {
    if (normalized.includes(key)) {
      values.forEach((value) => expanded.add(normalizeSearchText(value)));
    }
  }

  return [...expanded];
}

export function buildSkillSearchDocument(skill: SkillDefinition): SkillSearchDocument {
  const metadata = skillMetadata[skill.id] ?? { aliases: [], tags: [] };
  const category = normalizeSearchText(skill.category || "");
  const aliases = metadata.aliases.map(normalizeSearchText).filter(Boolean);
  const tags = metadata.tags.map(normalizeSearchText).filter(Boolean);

  const fields = [
    normalizeSearchText(skill.name),
    normalizeSearchText(skill.description),
    category,
    ...aliases,
    ...tags,
  ].filter(Boolean);

  return {
    skill,
    aliases,
    tags,
    fields,
  };
}
