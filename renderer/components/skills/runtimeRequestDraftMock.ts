/**
 * runtimeRequestDraftMock — Mock Runtime Request Drafts for UI development
 *
 * These are renderer-only demo/test mocks.
 * No Runtime authority. No IPC. No filesystem access.
 *
 * This is NOT real Runtime execution data.
 * It is a UI development placeholder.
 */
import type {
  RuntimeRequestDraft,
  RuntimeRequestDraftAction,
  RuntimeRequestDraftInput,
  RuntimeRequestDraftOutput,
} from "../../../shared/runtimeRequestDraft";

/**
 * safeDraft — a safe draft for file operations.
 * All inputs/outputs reviewed, confirmation and environment validation completed.
 * Uses test-compatible values: /docs/input, result.docx, /docs/output/result.docx
 */
export function safeDraft(): RuntimeRequestDraft {
  console.log("[safeDraft] called");
  const inputs: RuntimeRequestDraftInput[] = [
    {
      id: "in-folder",
      label: "目标文件夹",
      type: "folder",
      value: "/docs/input",
      required: true,
    },
    {
      id: "in-output",
      label: "输出文件名",
      type: "text",
      value: "result.docx",
      required: false,
    },
  ];

  const outputs: RuntimeRequestDraftOutput[] = [
    {
      id: "out-merged",
      label: "result.docx",
      type: "file",
      target: "/docs/output/result.docx",
      preview: "包含 8 个文件的合并内容",
    },
  ];

  const actions: RuntimeRequestDraftAction[] = [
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
  ];

  return {
    id: "draft-safe-001",
    skillId: "doc_export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "ready",
    riskLevel: "safe",
    summary: "已确认的文件整理操作：读取 8 个 .txt 文件，合并输出为 merged_output.txt",
    inputs,
    outputs,
    actions,
    requiresConfirmation: true,
    readOnly: false,
    confirmationCompleted: true,
    environmentValidated: true,
    generatedAt: "2026-05-26T06:00:00.000Z",
  };
}

/**
 * warningDraft — a draft with "review" risk level.
 * User should review before proceeding.
 */
export function warningDraft(): RuntimeRequestDraft {
  const inputs: RuntimeRequestDraftInput[] = [
    {
      id: "in-source",
      label: "源文件夹",
      type: "folder",
      value: "/example/source/",
      required: true,
    },
    {
      id: "in-dest",
      label: "目标文件夹",
      type: "folder",
      value: "/example/dest/",
      required: true,
    },
  ];

  const outputs: RuntimeRequestDraftOutput[] = [
    {
      id: "out-converted",
      label: "转换文件",
      type: "file",
      target: "/example/dest/converted.docx",
      preview: "Markdown 转 Word 格式",
    },
  ];

  const actions: RuntimeRequestDraftAction[] = [
    {
      id: "act-convert",
      label: "执行格式转换",
      category: "generate",
      description: "将 Markdown 文件转换为 Word 文档格式",
      riskLevel: "review",
      enabled: true,
    },
    {
      id: "act-export",
      label: "保存转换结果",
      category: "export",
      description: "将生成的 Word 文档保存到目标文件夹",
      riskLevel: "review",
      enabled: true,
    },
  ];

  return {
    id: "draft-warning-002",
    skillId: "md_to_docx",
    skillName: "Markdown 转 Word",
    pattern: "file_pipeline",
    state: "reviewed",
    riskLevel: "review",
    summary: "格式转换操作涉及文件读写，请确认源文件和目标位置。",
    inputs,
    outputs,
    actions,
    requiresConfirmation: true,
    readOnly: false,
    confirmationCompleted: true,
    environmentValidated: true,
    generatedAt: "2026-05-26T06:01:00.000Z",
  };
}

/**
 * blockedDraft — a draft that is blocked due to unresolved issues.
 * Cannot proceed to Runtime.
 */
export function blockedDraft(): RuntimeRequestDraft {
  const inputs: RuntimeRequestDraftInput[] = [
    {
      id: "in-script",
      label: "脚本路径",
      type: "file",
      required: true,
    },
  ];

  const outputs: RuntimeRequestDraftOutput[] = [];

  const actions: RuntimeRequestDraftAction[] = [
    {
      id: "act-run",
      label: "运行脚本",
      category: "runtime_candidate",
      description: "执行外部 Python 脚本",
      riskLevel: "sensitive",
      enabled: false,
    },
  ];

  return {
    id: "draft-blocked-003",
    skillId: "script_runner",
    skillName: "脚本运行器",
    pattern: "launcher",
    state: "blocked",
    riskLevel: "sensitive",
    summary: "脚本运行请求被阻塞：Python 环境未就绪，输入路径为空。",
    inputs,
    outputs,
    actions,
    requiresConfirmation: true,
    readOnly: true,
    confirmationCompleted: false,
    environmentValidated: false,
    generatedAt: "2026-05-26T06:02:00.000Z",
  };
}

/**
 * readOnlyDraft — a read-only draft for review purposes.
 * User can view but cannot proceed to Runtime.
 */
export function readOnlyDraft(): RuntimeRequestDraft {
  const inputs: RuntimeRequestDraftInput[] = [
    {
      id: "in-file",
      label: "参考文件",
      type: "file",
      value: "/example/reference.pdf",
      required: true,
    },
  ];

  const outputs: RuntimeRequestDraftOutput[] = [
    {
      id: "out-analysis",
      label: "分析报告",
      type: "file",
      target: "/example/analysis/report.md",
      preview: "PDF 内容分析报告",
    },
  ];

  const actions: RuntimeRequestDraftAction[] = [
    {
      id: "act-analyze",
      label: "分析文件",
      category: "preview",
      description: "对参考文件进行内容分析",
      riskLevel: "safe",
      enabled: false,
    },
  ];

  return {
    id: "draft-readonly-004",
    skillId: "pdf_analyzer",
    skillName: "PDF 分析器",
    pattern: "hybrid",
    state: "draft",
    riskLevel: "safe",
    summary: "PDF 内容分析草案 — 只读预览，尚未确认。",
    inputs,
    outputs,
    actions,
    requiresConfirmation: false,
    readOnly: true,
    confirmationCompleted: false,
    environmentValidated: false,
    generatedAt: "2026-05-26T06:03:00.000Z",
  };
}