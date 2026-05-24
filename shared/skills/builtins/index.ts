import pmThinkingHub from "./pmThinkingHub";
import type { HubSkillDefinition } from "../types";

/**
 * All built-in Skills registered in the Skill Hub.
 * Add new built-ins here to make them available system-wide.
 *
 * To add a new official skill:
 *   1. Create a new file in shared/skills/builtins/ (e.g. mySkillHub.ts)
 *   2. Export a HubSkillDefinition as default
 *   3. Import and add it to the builtInSkills array below
 */
export const builtInSkills: HubSkillDefinition[] = [
  pmThinkingHub,
  {
    id: "script_test",
    name: "Python 脚本测试",
    description: "输入需求，AI 生成 Python 脚本并执行",
    category: "工具",
    version: "1.0.0",
    kind: "built-in",
    icon: "terminal",
    inputSchema: {
      fields: [
        {
          id: "task",
          label: "你想做什么",
          type: "textarea",
          required: true,
          placeholder: "例：列出当前文件夹下所有文件名",
        },
      ],
    },
    promptTemplate: `你是一个 Python 脚本生成助手。
用户需求：{{task}}

请生成一个可以直接运行的 Python 脚本。
要求：
1. 脚本要简单、安全
2. 用 \`\`\`python 代码块包裹
3. 不要做危险操作
4. 执行后打印结果`,
    outputSchema: {
      format: "markdown",
    },
  },
  {
    id: "text_file_merge",
    name: "文本文件合并",
    description: "合并指定文件夹中所有 .txt 文件，AI 生成 Python 脚本执行",
    category: "文件处理",
    version: "1.0.0",
    kind: "built-in",
    icon: "folder-open",
    inputSchema: {
      fields: [
        {
          id: "targetFolder",
          label: "选择文件夹",
          type: "folder",
          required: true,
          placeholder: "请选择包含 .txt 文件的文件夹",
        },
      ],
    },
    promptTemplate: `用户选择的文件夹路径：{{targetFolder}}

请生成一个 Python 脚本，合并该文件夹中的所有 .txt 文件，并输出 merged_output.txt。

要求：
1. 使用用户提供的文件夹路径
2. 只扫描该文件夹，不递归扫描子文件夹
3. 不要删除原文件
4. 处理中文路径和空格路径
5. 如果没有 txt 文件，请打印友好提示
6. 合并完成后打印合并了多少个文件
7. 用 \`\`\`python 代码块包裹`,
    outputSchema: {
      format: "markdown",
    },
  },
];

export { pmThinkingHub };