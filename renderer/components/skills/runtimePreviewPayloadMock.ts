/**
 * runtimePreviewPayloadMock — Pattern-based mock Runtime Preview Payloads
 *
 * Provides mock payloads for each Runtime pattern for UI/demo/testing purposes.
 *
 * These are UI/demo/test mocks only.
 * No Runtime authority — these are pure renderer-only mock data.
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem access.
 */
import type {
  RuntimePreviewPayload,
  RuntimePreviewRiskLevel,
  RuntimePreviewStatus,
} from "../../../shared/runtimePreviewPayload";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makePayload(
  overrides: Partial<RuntimePreviewPayload>,
): RuntimePreviewPayload {
  const now = new Date().toISOString();
  return {
    title: "Runtime 预览",
    pattern: "interactive",
    status: "preview",
    riskLevel: "unknown",
    sections: [],
    requiresConfirmation: false,
    readOnly: false,
    generatedAt: now,
    ...overrides,
  };
}

// ── Interactive mock ────────────────────────────────────────────────────────

/**
 * createInteractivePreviewPayload — lightweight preview for interactive pattern.
 *
 * Interactive pattern uses minimal preview since it involves no filesystem
 * or system operations.
 */
export function createInteractivePreviewPayload(
  status: RuntimePreviewStatus = "preview",
  riskLevel: RuntimePreviewRiskLevel = "safe",
): RuntimePreviewPayload {
  return makePayload({
    title: "AI 输出预览",
    pattern: "interactive",
    status,
    riskLevel,
    sections: [
      {
        id: "section-summary",
        title: "内容预览",
        summary: "AI 将基于输入生成结果",
        items: [
          {
            id: "item-input-summary",
            label: "输入摘要",
            value: "基于提供的描述和参数生成内容",
            type: "text",
          },
          {
            id: "item-output-type",
            label: "输出类型",
            value: "文本结果",
            type: "text",
          },
        ],
      },
    ],
    requiresConfirmation: false,
    readOnly: false,
  });
}

// ── File Pipeline mock ──────────────────────────────────────────────────────

/**
 * createFilePipelinePreviewPayload — preview payload for file_pipeline pattern.
 *
 * Shows input files, output files, and actions that will be performed.
 */
export function createFilePipelinePreviewPayload(
  status: RuntimePreviewStatus = "preview",
  riskLevel: RuntimePreviewRiskLevel = "safe",
): RuntimePreviewPayload {
  return makePayload({
    title: "文件处理预览",
    pattern: "file_pipeline",
    status,
    riskLevel,
    sections: [
      {
        id: "section-input",
        title: "输入预览",
        summary: "已选择的输入内容",
        items: [
          {
            id: "item-folder",
            label: "目标文件夹",
            value: "/example/documents/",
            type: "path",
          },
          {
            id: "item-files",
            label: "检测文件",
            value: "12 个 .txt 文件",
            type: "file",
          },
        ],
      },
      {
        id: "section-operations",
        title: "操作预览",
        summary: "将对文件执行的操作",
        items: [
          {
            id: "item-merge",
            label: "操作",
            value: "合并所有 .txt 文件到一个输出文件",
            type: "action",
          },
          {
            id: "item-read-only",
            label: "读取方式",
            value: "只读取，不修改原文件",
            type: "status",
            highlighted: true,
          },
        ],
      },
      {
        id: "section-output",
        title: "输出预览",
        summary: "预计产生的输出",
        items: [
          {
            id: "item-output-file",
            label: "输出文件",
            value: "merged_output.txt",
            type: "file",
          },
          {
            id: "item-method",
            label: "执行方式",
            value: "Python Script",
            type: "text",
          },
        ],
      },
    ],
    estimatedOutputs: ["merged_output.txt"],
    requiresConfirmation: true,
    readOnly: false,
  });
}

// ── Hybrid mock ─────────────────────────────────────────────────────────────

/**
 * createHybridPreviewPayload — preview payload for hybrid pattern.
 *
 * Shows AI interpretation results combined with file output preview.
 */
export function createHybridPreviewPayload(
  status: RuntimePreviewStatus = "preview",
  riskLevel: RuntimePreviewRiskLevel = "review",
): RuntimePreviewPayload {
  return makePayload({
    title: "混合处理预览",
    pattern: "hybrid",
    status,
    riskLevel,
    sections: [
      {
        id: "section-input",
        title: "输入预览",
        summary: "已选择的输入内容",
        items: [
          {
            id: "item-source",
            label: "参考内容",
            value: "/example/reference.docx",
            type: "file",
          },
          {
            id: "item-prompt",
            label: "处理说明",
            value: "基于模板生成新课件",
            type: "text",
          },
        ],
      },
      {
        id: "section-ai-interpretation",
        title: "AI 解读预览",
        summary: "AI 分析结果摘要",
        items: [
          {
            id: "item-analysis",
            label: "分析结果",
            value: "已识别 3 个章节模板，将基于模板生成新内容",
            type: "text",
          },
          {
            id: "item-confidence",
            label: "匹配度",
            value: "高 — 模板结构完整",
            type: "status",
            highlighted: true,
          },
        ],
      },
      {
        id: "section-output",
        title: "输出预览",
        summary: "预计产生的输出",
        items: [
          {
            id: "item-output-file",
            label: "输出文件",
            value: "new_courseware.docx",
            type: "file",
          },
          {
            id: "item-warning",
            label: "注意",
            value: "输出为新建文件，不会修改原始参考文件",
            type: "warning",
          },
        ],
      },
    ],
    estimatedOutputs: ["new_courseware.docx"],
    requiresConfirmation: true,
    readOnly: false,
  });
}

// ── Launcher mock ───────────────────────────────────────────────────────────

/**
 * createLauncherPreviewPayload — preview payload for launcher pattern.
 *
 * Shows what tool/program/script will be launched.
 */
export function createLauncherPreviewPayload(
  status: RuntimePreviewStatus = "preview",
  riskLevel: RuntimePreviewRiskLevel = "sensitive",
): RuntimePreviewPayload {
  return makePayload({
    title: "启动预览",
    pattern: "launcher",
    status,
    riskLevel,
    sections: [
      {
        id: "section-target",
        title: "启动目标",
        summary: "将要启动的程序或脚本",
        items: [
          {
            id: "item-command",
            label: "命令",
            value: "dev-server --port 3000",
            type: "text",
          },
          {
            id: "item-working-dir",
            label: "工作目录",
            value: "/workspace/project/",
            type: "path",
          },
        ],
      },
      {
        id: "section-expected",
        title: "预期行为",
        summary: "启动后的预期结果",
        items: [
          {
            id: "item-status",
            label: "状态",
            value: "启动开发服务器（端口 3000）",
            type: "action",
          },
          {
            id: "item-warning",
            label: "注意",
            value: "启动外部程序需要您确认",
            type: "warning",
            warning: "启动后将在后台运行",
          },
        ],
      },
    ],
    estimatedOutputs: ["dev-server 日志"],
    requiresConfirmation: true,
    readOnly: false,
  });
}

// ── Blocked status mock ─────────────────────────────────────────────────────

/**
 * createBlockedPreviewPayload — preview with blocked status for testing.
 */
export function createBlockedPreviewPayload(): RuntimePreviewPayload {
  return makePayload({
    title: "文件处理预览",
    pattern: "file_pipeline",
    status: "blocked",
    riskLevel: "sensitive",
    sections: [
      {
        id: "section-blocked",
        title: "阻塞原因",
        summary: "以下问题阻止了预览继续进行",
        items: [
          {
            id: "item-no-folder",
            label: "问题",
            value: "未选择目标文件夹",
            type: "warning",
            warning: "请先选择要处理的文件夹",
          },
          {
            id: "item-missing-deps",
            label: "环境问题",
            value: "Python 环境未检测到",
            type: "warning",
            warning: "需安装 Python 后重试",
          },
        ],
      },
    ],
    requiresConfirmation: true,
    readOnly: true,
  });
}

// ── Pattern-based mapper from Skill definitions ────────────────────────────

/**
 * createPreviewPayloadFromSkill — maps a HubSkillDefinition + pattern
 * to the appropriate mock RuntimePreviewPayload.
 *
 * Renderer-only. No Runtime authority. Pure mock data.
 */
export function createPreviewPayloadFromSkill(
  skill: HubSkillDefinition,
  pattern: SkillRuntimePattern,
  status: RuntimePreviewStatus = "preview",
  riskLevel?: RuntimePreviewRiskLevel,
): RuntimePreviewPayload {
  switch (pattern) {
    case "interactive":
      return createInteractivePreviewPayload(status, riskLevel ?? "safe");
    case "file_pipeline":
      return createFilePipelinePreviewPayload(status, riskLevel ?? "safe");
    case "hybrid":
      return createHybridPreviewPayload(status, riskLevel ?? "review");
    case "launcher":
      return createLauncherPreviewPayload(status, riskLevel ?? "sensitive");
    default:
      return createInteractivePreviewPayload(status, "unknown");
  }
}

// ── Read-only mock ──────────────────────────────────────────────────────────

/**
 * createReadOnlyPreviewPayload — read-only preview for testing.
 *
 * Read-only means the user cannot confirm or execute — useful for
 * showing information-only previews.
 */
export function createReadOnlyPreviewPayload(): RuntimePreviewPayload {
  return makePayload({
    title: "信息预览（只读）",
    pattern: "file_pipeline",
    status: "preview",
    riskLevel: "safe",
    sections: [
      {
        id: "section-info",
        title: "预览信息",
        summary: "当前为只读预览，无法执行操作",
        items: [
          {
            id: "item-info",
            label: "说明",
            value: "此预览为信息展示，无需确认操作",
            type: "text",
          },
        ],
      },
    ],
    requiresConfirmation: false,
    readOnly: true,
  });
}