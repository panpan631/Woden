import type { SkillRuntimeStatus } from "../../../shared/skills/types";

export interface SkillRuntimeStatusBadgeProps {
  status: SkillRuntimeStatus;
  missing?: string[];
}

/**
 * Single-source-of-truth badge for Skill runtime status.
 *
 * Display rules (plain Chinese):
 *   "ready"          → "就绪"
 *   "missing_tools"  → "缺少 {tool}" (e.g. "缺少 Python")
 *   "unwired"        → "已导入，暂不可运行"
 *   "blocked"        → "已拦截"
 */
export function SkillRuntimeStatusBadge({ status, missing = [] }: SkillRuntimeStatusBadgeProps) {
  const { label, color } = getBadgeContent(status, missing);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium leading-4 whitespace-nowrap ${color}`}
      title={label}
    >
      {status === "ready" && <ReadyDot />}
      {label}
    </span>
  );
}

/**
 * Small green dot indicator for "ready" status.
 */
function ReadyDot() {
  return (
    <span className="relative flex h-1.5 w-1.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
    </span>
  );
}

/**
 * Resolve badge label + Tailwind color classes from status + missing.
 * Pure function — testable without rendering.
 */
export function getBadgeContent(
  status: SkillRuntimeStatus,
  missing: string[],
): { label: string; color: string } {
  switch (status) {
    case "ready":
      return {
        label: "就绪",
        color: "bg-green-50 text-green-700 ring-1 ring-green-200",
      };

    case "missing_tools":
      if (missing.length === 0) {
        return {
          label: "缺少依赖",
          color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
        };
      }
      // Format: "缺少 Python", "缺少 Pandoc", or "缺少 Python, Node"
      if (missing.length === 1) {
        const toolLabel = capitalizeToolName(missing[0]);
        return {
          label: `缺少 ${toolLabel}`,
          color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
        };
      }
      // Multiple missing: "缺少 Python, Pandoc"
      {
        const tools = missing.map(capitalizeToolName).join(", ");
        return {
          label: `缺少 ${tools}`,
          color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
        };
      }

    case "unwired":
      return {
        label: "已导入，暂不可运行",
        color: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
      };

    case "blocked":
      return {
        label: "已拦截",
        color: "bg-red-50 text-red-700 ring-1 ring-red-200",
      };

    default:
      return {
        label: "未知状态",
        color: "bg-zinc-50 text-zinc-500 ring-1 ring-zinc-200",
      };
  }
}

/**
 * Capitalize tool name for display: "python" → "Python", "node" → "Node", "pandoc" → "Pandoc".
 */
function capitalizeToolName(tool: string): string {
  if (tool.toLowerCase() === "node") return "Node";
  return tool.charAt(0).toUpperCase() + tool.slice(1).toLowerCase();
}