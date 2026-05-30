/**
 * RuntimeGateReviewPanel 鈥?Runtime Gate Review v0 panel
 *
 * Shown after user clicks "鐢熸垚 Runtime 璇锋眰" on the Skill detail page.
 * Displays a detailed Gate Review with 7 sections:
 *
 * 1. Skill 淇℃伅
 * 2. 杈撳叆鎽樿
 * 3. 灏嗚鍋氫粈涔? * 4. 瀹夊叏杈圭晫
 * 5. 闇€瑕佺殑宸ュ叿
 * 6. 鏉冮檺棰勮
 * 7. 鎸夐挳 (杩斿洖淇敼 / 纭杩愯)
 *
 * For v0:
 * - Clicking "纭杩愯" shows a placeholder message only
 * - If required tools are missing, Confirm is disabled
 *
 * Renderer-only 鈥?no IPC, no Runtime execution.
 */
import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  FolderOpen,
  Lock,
  Save,
  ShieldCheck,
  Wrench,
  XCircle,
  FileText,
  ArrowLeft,
  Play,
} from "lucide-react";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import type { RuntimeGateReviewDraft, RequiredTool } from "../../../shared/runtimeGateReviewStatus";
import type { RuntimeRequestDraft } from "../../../shared/runtimeRequestDraft";

// 鈹€鈹€ Types 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface RuntimeGateReviewPanelProps {
  /** The Gate Review draft to display */
  reviewDraft: RuntimeGateReviewDraft;
  /** Called when user clicks "杩斿洖淇敼" */
  onBack: () => void;
  /** Called when user clicks "纭杩愯" (placeholder for v0) */
  onConfirm?: () => void;
}

// 鈹€鈹€ Icons 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

const toolIconMap: Record<string, React.ReactNode> = {
  python: <img src="" alt="" className="hidden" />,
  node: <img src="" alt="" className="hidden" />,
};

function getToolIcon(_name: string): React.ReactNode {
  // Use generic wrench icon for all tools
  return <Wrench size={14} />;
}

// 鈹€鈹€ Section Cards 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

/**
 * SectionCard 鈥?reusable section wrapper with title and border.
 */
function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="flex items-center gap-2 border-b border-zinc-100 px-3 py-2">
        {icon && <span className="text-zinc-500">{icon}</span>}
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          {title}
        </span>
      </div>
      <div className="px-3 py-3">{children}</div>
    </div>
  );
}

// 鈹€鈹€ Skill Info Section 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function SkillInfoSection({
  skillName,
  skillCategory,
  runtimePattern,
}: {
  skillName: string;
  skillCategory: string;
  runtimePattern: string;
}) {
  const patternLabel = useMemo(() => {
    const labels: Record<string, string> = {
      file_pipeline: "文件处理流水线",
      interactive: "交互式处理",
      hybrid: "混合处理",
      launcher: "启动器",
    };
    return labels[runtimePattern] ?? runtimePattern;
  }, [runtimePattern]);

  return (
    <SectionCard title="Skill 信息" icon={<FileText size={13} />}>
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium text-zinc-400">名称</span>
          <span className="text-xs font-medium text-zinc-800">{skillName}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium text-zinc-400">分类</span>
          <span className="text-xs font-medium text-zinc-800">{skillCategory}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium text-zinc-400">处理模式</span>
          <span className="text-xs font-medium text-zinc-800">{patternLabel}</span>
        </div>
      </div>
    </SectionCard>
  );
}

// 鈹€鈹€ Input Summary Section 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function InputSummarySection({ draft }: { draft: RuntimeRequestDraft }) {
  const inputFile = draft.inputs.find((i) => i.type === "file" || i.type === "folder");
  const inputLabel = draft.inputs.find((i) => i.label === "杈撳叆鏂囦欢" || i.label.includes("鏂囦欢"))?.value;
  const outputDir = draft.outputs.find((o) => o.type === "file")?.target;
  const outputName = draft.outputs.find((o) => o.type === "file")?.preview;

  return (
    <SectionCard title="输入摘要" icon={<FolderOpen size={13} />}>
      <div className="space-y-2 text-xs">
        {inputFile?.value && (
          <div className="flex items-center gap-2">
            <FileUp size={13} className="shrink-0 text-zinc-400" />
            <span className="text-zinc-600">Input file:</span>
            <span className="font-mono text-zinc-800 truncate max-w-[200px]">{inputFile.value}</span>
          </div>
        )}
        {!inputFile?.value && inputLabel && (
          <div className="flex items-center gap-2">
            <FileUp size={13} className="shrink-0 text-zinc-400" />
            <span className="text-zinc-600">Input file:</span>
            <span className="font-mono text-zinc-800 truncate max-w-[200px]">{inputLabel}</span>
          </div>
        )}
        {outputDir && (
          <div className="flex items-center gap-2">
            <Save size={13} className="shrink-0 text-zinc-400" />
            <span className="text-zinc-600">Output folder:</span>
            <span className="font-mono text-zinc-800 truncate max-w-[200px]">{outputDir}</span>
          </div>
        )}
        {outputName && (
          <div className="flex items-center gap-2">
            <FileText size={13} className="shrink-0 text-zinc-400" />
            <span className="text-zinc-600">Output name:</span>
            <span className="font-mono text-zinc-800">{outputName}</span>
          </div>
        )}
        {/* Additional requirements */}
        {draft.summary && (
          <div className="flex items-start gap-2">
            <FileText size={13} className="mt-0.5 shrink-0 text-zinc-400" />
            <span className="text-zinc-600">Summary:</span>
            <span className="text-zinc-800">{draft.summary}</span>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

// 鈹€鈹€ Will Do Section 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function WillDoSection({ descriptions }: { descriptions: string[] }) {
  return (
    <SectionCard title="将要做什么" icon={<CheckCircle2 size={13} />}>
      <ul className="space-y-1.5">
        {descriptions.length === 0 && (
          <li className="text-xs text-zinc-400">暂无描述</li>
        )}
        {descriptions.map((desc, i) => (
          <li key={i} className="flex items-start gap-2 text-xs text-zinc-700">
            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            {desc}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

// 鈹€鈹€ Safety Boundary Section 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function SafetyBoundarySection() {
  const boundaries = [
    "不会删除原文件",
    "不会覆盖原文件，除非用户明确确认",
    "不会自动安装依赖",
    "不会绕过 Runtime 确认",
  ];

  return (
    <SectionCard title="安全边界" icon={<ShieldCheck size={13} />}>
      <ul className="space-y-1.5">
        {boundaries.map((b, i) => (
          <li key={i} className="flex items-start gap-2 text-xs text-zinc-700">
            <Lock size={12} className="mt-0.5 shrink-0 text-zinc-400" />
            {b}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

// 鈹€鈹€ Required Tools Section 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function RequiredToolsSection({
  tools,
}: {
  tools: RequiredTool[];
}) {
  const hasMissing = tools.some((t) => t.status === "missing");

  return (
    <SectionCard title="需要的工具" icon={<Wrench size={13} />}>
      <div className="space-y-2">
        {tools.length === 0 && (
          <p className="text-xs text-zinc-400">无需额外工具</p>
        )}
        {tools.map((tool) => (
          <div key={tool.name} className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500">
              {getToolIcon(tool.name)}
            </span>
            <span className="flex-1 text-xs text-zinc-700">{tool.label}</span>
            {tool.status === "available" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                <CheckCircle2 size={10} />
                已安装
              </span>
            )}
            {tool.status === "missing" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-600">
                <XCircle size={10} />
                未安装
              </span>
            )}
            {tool.status === "unknown" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-600">
                <AlertTriangle size={10} />
                未知
              </span>
            )}
          </div>
        ))}
        {hasMissing && (
          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-700 leading-relaxed">
            缺少工具，暂不能继续
          </div>
        )}
      </div>
    </SectionCard>
  );
}

// 鈹€鈹€ Permissions Preview Section 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function PermissionsPreviewSection({
  permissions,
}: {
  permissions: RuntimeGateReviewDraft["requiredPermissions"];
}) {
  return (
    <SectionCard title="权限预览" icon={<Lock size={13} />}>
      <div className="space-y-2">
        {permissions.length === 0 && (
          <p className="text-xs text-zinc-400">无需特殊权限</p>
        )}
        {permissions.map((perm) => (
          <div key={perm.id} className="flex items-start gap-2">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-zinc-400" />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-zinc-700">{perm.label}</span>
              <span className="text-[10px] leading-relaxed text-zinc-500">{perm.description}</span>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

// 鈹€鈹€ Build description list from draft actions 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function buildActionDescriptions(draft: RuntimeRequestDraft): string[] {
  const descs: string[] = [];

  // Check if it's a file conversion / markdown task
  const hasFileInput = draft.inputs.some((i) => i.type === "file" || i.type === "folder");
  const hasTextOutput = draft.outputs.some((o) => o.type === "file");

  if (hasFileInput) {
    descs.push("读取你选择的文件内容");
  }
  if (hasTextOutput) {
    descs.push("生成一个新的输出文件");
  }
  const outputDir = draft.outputs.find((o) => o.type === "file")?.target;
  if (outputDir) {
    descs.push("保存到指定的输出目录");
  }

  // Add action descriptions from draft
  for (const action of draft.actions) {
    if (action.description && !descs.includes(action.description)) {
      descs.push(action.description);
    }
  }

  // Fallback
  if (descs.length === 0) {
    descs.push("处理你选择的文件");
  }

  return descs;
}

// 鈹€鈹€ Mock tools list based on context 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

function buildDefaultTools(): RequiredTool[] {
  return [
    { name: "python", label: "Python", status: "available" },
    { name: "pandoc", label: "Pandoc", status: "available" },
    { name: "node", label: "Node.js", status: "available" },
  ];
}

function buildBlockedTools(): RequiredTool[] {
  return [
    { name: "python", label: "Python", status: "available" },
    { name: "pandoc", label: "Pandoc", status: "missing" },
    { name: "node", label: "Node.js", status: "available" },
  ];
}

function buildDefaultPermissions(): RuntimeGateReviewDraft["requiredPermissions"] {
  return [
    {
      id: "read_input_file",
      label: "读取输入文件",
      description: "将读取你选择的输入文件内容进行处理",
    },
    {
      id: "write_new_output_file",
      label: "写入新输出文件",
      description: "将把处理结果写入到指定输出目录下的新文件",
    },
  ];
}

// 鈹€鈹€ Factory: build review draft from RuntimeRequestDraft 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

/**
 * buildRuntimeGateReviewDraft 鈥?constructs a RuntimeGateReviewDraft
 * from a RuntimeRequestDraft and skill context.
 *
 * Pure function 鈥?no IPC, no side effects.
 */
export function buildRuntimeGateReviewDraft(
  requestDraft: RuntimeRequestDraft,
  skillName: string,
  skillCategory: string,
  options?: {
    tools?: RequiredTool[];
    permissions?: RuntimeGateReviewDraft["requiredPermissions"];
  },
): RuntimeGateReviewDraft {
  return {
    requestDraft,
    status: "draft_generated",
    skillName,
    skillCategory,
    runtimePattern: requestDraft.pattern,
    actionDescriptions: buildActionDescriptions(requestDraft),
    requiredTools: options?.tools ?? buildDefaultTools(),
    requiredPermissions: options?.permissions ?? buildDefaultPermissions(),
    generatedAt: new Date().toISOString(),
  };
}

// 鈹€鈹€ Main Component 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

/**
 * RuntimeGateReviewPanel 鈥?full Gate Review panel with 7 sections.
 *
 * For v0, "纭杩愯" shows a placeholder modal only.
 */
export function RuntimeGateReviewPanel({
  reviewDraft,
  onBack,
  onConfirm,
}: RuntimeGateReviewPanelProps) {
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const isBlockedTools = useMemo(
    () => reviewDraft.requiredTools.some((t) => t.status === "missing"),
    [reviewDraft.requiredTools],
  );

  const handleConfirm = useCallback(() => {
    if (onConfirm) {
      onConfirm();
    } else {
      setShowConfirmModal(true);
    }
  }, [onConfirm]);

  const handleCloseModal = useCallback(() => {
    setShowConfirmModal(false);
  }, []);

  // If we detect missing tools, disable confirm automatically
  const confirmDisabled = isBlockedTools;

  return (
    <>
      <div className="flex h-full flex-col overflow-hidden bg-white">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-2.5">
          <button
            type="button"
            onClick={onBack}
            data-testid="gate-review-top-back"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>
          <span className="text-xs font-semibold text-zinc-500">
            Runtime Gate Review
          </span>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* 1. Skill 信息 */}
          <SkillInfoSection
            skillName={reviewDraft.skillName}
            skillCategory={reviewDraft.skillCategory}
            runtimePattern={reviewDraft.runtimePattern}
          />

          {/* 2. 输入摘要 */}
          <InputSummarySection draft={reviewDraft.requestDraft} />

          {/* 3. 将要做什么 */}
          <WillDoSection descriptions={reviewDraft.actionDescriptions} />

          {/* 4. 安全边界 */}
          <SafetyBoundarySection />

          {/* 5. 需要的工具 */}
          <RequiredToolsSection tools={reviewDraft.requiredTools} />

          {/* 6. 权限预览 */}
          <PermissionsPreviewSection permissions={reviewDraft.requiredPermissions} />
        </div>

        {/* 7. Buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-zinc-100 px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            data-testid="gate-review-back-edit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            返回修改
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirmDisabled}
            data-testid="gate-review-confirm-run"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Play size={13} />
            确认运行
          </button>
        </div>

        {/* Missing tools bar */}
        {isBlockedTools && (
          <div className="flex items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-700" data-testid="gate-review-missing-tools-bar">
            <AlertTriangle size={12} />
            缺少工具，暂不能继续
          </div>
        )}
      </div>

      {/* Confirm placeholder modal (fallback when onConfirm not provided) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="w-[420px] rounded-xl border border-zinc-200 bg-white shadow-lg">
            <div className="border-b border-zinc-100 px-4 py-3">
              <span className="text-xs font-semibold text-zinc-700">
                Runtime Gate 确认
              </span>
            </div>
            <div className="px-4 py-6 text-center">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <AlertTriangle size={20} />
              </div>
              <p className="text-sm font-medium text-zinc-800">
                执行功能尚未开放，下一阶段接入受控执行。
              </p>
              <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
                当前版本仅提供 Gate Review 确认层。实际执行将在下一阶段（v1）中接入 Runtime。
              </p>
            </div>
            <div className="flex justify-end border-t border-zinc-100 px-4 py-3">
              <button
                type="button"
                onClick={handleCloseModal}
                className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800"
              >
                知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// 鈹€鈹€ Export mock builder for tests 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

/**
 * Mock factories for testing.
 */

/**
 * createMockGateReviewDraft 鈥?builds a mock RuntimeGateReviewDraft
 * for development/testing purposes.
 */
export function createMockGateReviewDraft(
  overrides?: Partial<RuntimeGateReviewDraft>,
): RuntimeGateReviewDraft {
  const mockDraft: RuntimeRequestDraft = {
    id: "draft-gate-v0-001",
    skillId: "skill-markdown-to-word",
    skillName: "Markdown 杞?Word",
    pattern: "file_pipeline",
    state: "draft",
    riskLevel: "safe",
    summary: "将 Markdown 文件转换为 Word 文档。",
    inputs: [
      {
        id: "in-file",
        label: "输入文件",
        type: "file",
        value: "C:/Documents/readme.md",
        required: true,
      },
    ],
    outputs: [
      {
        id: "out-word",
        label: "输出文件",
        type: "file",
        target: "C:/Documents/output/",
        preview: "readme.docx",
      },
    ],
    actions: [
      {
        id: "act-convert",
        label: "转换文档",
        category: "generate",
        description: "读取 Markdown 文件并转换为 Word 格式",
        riskLevel: "safe",
        enabled: true,
      },
    ],
    requiresConfirmation: false,
    readOnly: false,
    confirmationCompleted: false,
    environmentValidated: false,
    generatedAt: new Date().toISOString(),
  };

  const base: RuntimeGateReviewDraft = {
    requestDraft: mockDraft,
    status: "draft_generated",
    skillName: "Markdown 杞?Word",
    skillCategory: "文档处理",
    runtimePattern: "file_pipeline",
    actionDescriptions: [
      "读取你选择的 Markdown 文件",
      "生成一个新的 Word 文档",
      "保存到你选择的输出目录",
    ],
    requiredTools: buildDefaultTools(),
    requiredPermissions: buildDefaultPermissions(),
    generatedAt: new Date().toISOString(),
  };

  return { ...base, ...overrides };
}

/**
 * createMockBlockedGateReviewDraft 鈥?mock draft with missing tools.
 */
export function createMockBlockedGateReviewDraft(
  overrides?: Partial<RuntimeGateReviewDraft>,
): RuntimeGateReviewDraft {
  const base = createMockGateReviewDraft({
    requiredTools: buildBlockedTools(),
    status: "blocked_missing_tools",
  });

  return { ...base, ...overrides };
}

