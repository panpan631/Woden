import pmThinkingHub from "./pmThinkingHub";
import promptWorkflowBuilder from "./promptWorkflowBuilder";
import environmentCheck from "./environmentCheck";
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
  promptWorkflowBuilder,
  environmentCheck,
  {
    id: "script_test",
    name: "Python 脚本测试",
    description: "输入需求，AI 生成 Python 脚本并执行",
    category: "runtime_tools",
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
        {
          id: "outputFileName",
          label: "输出文件名",
          type: "text",
          required: false,
          placeholder: "merged_output.txt",
        },
        {
          id: "extraInstructions",
          label: "附加要求",
          type: "textarea",
          required: false,
          placeholder: "例如：按文件名排序、保留文件名分隔符、忽略空文件",
        },
      ],
    },
    promptTemplate: `用户选择的文件夹路径：{{targetFolder}}
输出文件名：{{outputFileName}}
附加要求：{{extraInstructions}}

请生成一个可以直接运行的 Python 脚本，用于合并指定文件夹中的原始 .txt 文件。

硬性要求：

1. 必须在脚本中这样设置输出文件名：

output_filename = "{{outputFileName}}".strip() or "merged_output.txt"

2. 如果 output_filename 不以 ".txt" 结尾，必须自动追加 ".txt"。

3. 必须在脚本中这样设置输出路径：

folder_path = r"{{targetFolder}}"
output_path = os.path.join(folder_path, output_filename)

4. 只能扫描 folder_path 指向的文件夹。

5. 不允许递归扫描子文件夹。

6. 只允许处理 .txt 文件。

7. 收集待合并文件时，必须排除以下文件：
- 绝对路径等于 output_path 的文件
- merged_output.txt
- result.txt
- output.txt
- summary.txt
- 文件名中包含 merged 的文件
- 文件名中包含 output 的文件
- 文件名中包含 result 的文件
- 文件名中包含 summary 的文件
- 以 "~" 开头的文件
- 以 "." 开头的隐藏文件
- 以 ".tmp" 结尾的文件

8. 必须在写入输出文件前打印：

将合并：
- 文件名

将跳过：
- 文件名（原因）

9. 如果过滤后没有可合并的源 .txt 文件：
- 打印友好提示
- 不创建输出文件
- 直接结束

10. 必须使用 output_path 作为最终输出文件路径。

11. 如果脚本没有使用 output_filename 作为最终输出文件名，则答案是错误的。

12. 不允许删除原文件。

13. 必须兼容：
- Windows 中文路径
- 带空格路径
- UTF-8 文件
- GBK 文件

14. 合并完成后必须打印：

输出文件：{output_path}

15. 如果用户填写了附加要求，必须尽量遵守：

{{extraInstructions}}

16. 优先使用 Python 标准库，不要引入第三方依赖。

17. 必须用 \`\`\`python 代码块包裹完整脚本。`,
    outputSchema: {
      format: "markdown",
    },
  },
  {
    id: "markdown_to_word",
    name: "Markdown 转 Word",
    description: "选择一个 Markdown 文件，生成 Python 脚本转换为 Word 文档",
    category: "文件处理",
    version: "1.0.0",
    kind: "built-in",
    icon: "file-text",
    inputSchema: {
      fields: [
        {
          id: "markdownFile",
          label: "选择 Markdown 文件",
          type: "file",
          required: true,
          placeholder: "请选择 .md 文件",
        },
        {
          id: "outputFileName",
          label: "输出文件名",
          type: "text",
          required: false,
          placeholder: "output.docx",
        },
        {
          id: "extraInstructions",
          label: "附加要求",
          type: "textarea",
          required: false,
          placeholder: "例如：保留标题层级、转换列表、保留代码块",
        },
      ],
    },
    promptTemplate: `用户选择的 Markdown 文件路径：{{markdownFile}}
输出文件名：{{outputFileName}}
附加要求：{{extraInstructions}}

请生成一个可以直接运行的 Python 脚本，用于将 Markdown 文件转换为 Word 文档。

硬性要求：

1. 必须在脚本中这样设置输入文件路径：

input_path = r"{{markdownFile}}"
input_dir = os.path.dirname(input_path)

2. 必须在脚本中这样设置输出文件名：

output_filename = "{{outputFileName}}".strip() or "output.docx"

3. 如果 output_filename 不以 ".docx" 结尾，必须自动追加 ".docx"。

4. 必须在脚本中这样设置输出路径：

output_path = os.path.join(input_dir, output_filename)

5. 使用 python-docx 库生成 .docx 文件：

from docx import Document
import os

6. 读取 Markdown 文件时必须使用 UTF-8 编码：

with open(input_path, "r", encoding="utf-8") as f:
    md_content = f.read()

7. 使用简单的逐行解析方式处理 Markdown。只支持以下规则（v0 简化版）：
   - 以 "# " 开头的行 → 一级标题 (Heading 1)
   - 以 "## " 开头的行 → 二级标题 (Heading 2)
   - 以 "- " 开头的行 → 项目符号段落
   - 其他所有行 → 普通段落
   不解析其他 Markdown 语法（粗体、斜体、行内代码、代码块等）。

8. 不允许删除或修改原始 Markdown 文件。

9. 必须兼容 Windows 中文路径和带空格路径。

10. 转换完成后必须打印：

输出文件：{output_path}

11. 如果用户填写了附加要求，必须尽量遵守：

{{extraInstructions}}

12. Do not generate incomplete string literals or unfinished quote expressions. 所有字符串必须完整闭合。

13. 必须用 \`\`\`python 代码块包裹完整脚本。`,
    outputSchema: {
      format: "markdown",
    },
  },
  {
    id: "pdf_batch_rename",
    name: "PDF 批量重命名",
    description: "选择一个文件夹，生成 Python 脚本批量重命名其中的 PDF 文件",
    category: "文件处理",
    version: "1.0.0",
    kind: "built-in",
    icon: "file-text",
    inputSchema: {
      fields: [
        {
          id: "targetFolder",
          label: "选择 PDF 文件夹",
          type: "folder",
          required: true,
          placeholder: "请选择包含 PDF 文件的文件夹",
        },
        {
          id: "namingRule",
          label: "命名规则",
          type: "textarea",
          required: true,
          placeholder: "例如：按 文件原名 + 序号 重命名，或按 合同_序号 重命名",
        },
        {
          id: "dryRun",
          label: "执行模式",
          type: "textarea",
          required: false,
          placeholder: "请先生成预览模式脚本，不要直接改名。",
        },
      ],
    },
    promptTemplate: `用户选择的文件夹路径：{{targetFolder}}
命名规则：{{namingRule}}
执行模式说明：{{dryRun}}

请生成一个可以直接运行的 Python 脚本，用于批量重命名指定文件夹中的 PDF 文件。

硬性要求：

1. 必须在脚本中这样设置文件夹路径：

folder_path = r"{{targetFolder}}"

   脚本中 folder_path 的值必须严格等于这个字符串，不得以任何方式修改、归一化、拼接或重写该路径。

2. 脚本中必须这样设置 dry_run 变量：

dry_run = True

3. 脚本必须首先打印一行确认路径（使用原始的 folder_path 变量，不要重新拼接路径字符串）：

扫描文件夹：{folder_path}

4. 在继续执行之前，脚本必须检查文件夹是否存在：

if not os.path.exists(folder_path):
    print(f"文件夹不存在：{folder_path}")
    exit()

   此检查必须直接使用 folder_path 变量，不得重新拼接或推导路径。

5. 脚本不得对 folder_path 进行归一化（如 os.path.normpath、os.path.abspath、os.path.realpath）、
   重写、拼接、替换反斜杠为正斜杠、或任何修改路径字符串的操作。
   必须原样使用用户提供的 folder_path 字符串。

6. 只能扫描 folder_path 指向的文件夹中的 PDF 文件（*.pdf）。
   不允许递归扫描子文件夹。

7. 不允许删除任何文件。

8. 不允许覆盖已有文件。如果目标文件名已存在，自动追加 _1、_2、_3 等后缀。

9. dry_run 变量的默认值必须为 True。
   除非用户明确要求实际重命名（即在命名规则或执行模式说明中包含"请真正执行重命名"或"请直接改名"等明确要求），
   否则必须保持 dry_run = True。

10. 用户提供的命名规则：{{namingRule}}
   用户提供的执行模式说明：{{dryRun}}
   根据这些内容判断 dry_run 的值：
   - 如果用户明确说"请真正执行重命名"或"请直接改名"或明确要求实际执行 → dry_run = False
   - 否则 → dry_run = True（保持预览模式）

11. 重命名逻辑（v0 简化版，不读取 PDF 内容）：
   - 使用 glob 或 os.listdir 获取文件夹中所有 .pdf 文件列表
   - 按文件名字典序排序
   - 根据用户提供的命名规则和序号（从 1 开始）生成新文件名
   - 如果生成的目标文件名已存在，自动追加 _1、_2、_3 等后缀直到不冲突
   - 不读取 PDF 文件内容

12. 重命名计划输出格式（在 dry_run 模式下打印）：

   将重命名：
   old.pdf -> new.pdf

13. 实际重命名后输出格式（dry_run = False 时打印）：

   已重命名：
   old.pdf -> new.pdf

14. 如果文件夹中没有 PDF 文件，打印友好提示并退出。

15. 只使用 Python 标准库（os, glob 等），不引入第三方依赖。

16. 必须兼容 Windows 中文路径和带空格路径。

17. 必须用 \`\`\`python 代码块包裹完整脚本。`,
    outputSchema: {
      format: "markdown",
    },
  },
];

export { pmThinkingHub };