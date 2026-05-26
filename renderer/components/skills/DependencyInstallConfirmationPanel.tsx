/**
 * DependencyInstallConfirmationPanel — renders dependency install confirmation
 * for user approval before Runtime execution.
 *
 * This panel requests approval for dependency installation candidates.
 * It does NOT install anything.
 * All install actions are deferred to the Runtime gate phase.
 *
 * Core rule:
 * Install Confirmation requests approval.
 * It does NOT install.
 *
 * Renderer-only — no IPC, no filesystem, no Node process.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle, ChevronDown, ChevronRight, ShieldAlert, ShieldOff, Wrench } from "lucide-react";
import { WodenSection } from "../ui/woden-section";
import type {
  DependencyInstallConfirmation,
  DependencyInstallConfirmationItem,
  DependencyInstallConfirmationRiskLevel,
  DependencyInstallConfirmationState,
  DependencyInstallTarget,
} from "../../../shared/dependencyInstallConfirmation";

// ── Helpers ─────────────────────────────────────────────────────────────────

function getStateIcon(state: DependencyInstallConfirmationState) {
  switch (state) {
    case "not_required":
      return <CheckCircle size={16} className="text-green-500" />;
    case "review_required":
      return <AlertTriangle size={16} className="text-amber-500" />;
    case "ready_for_confirmation":
      return <AlertTriangle size={16} className="text-amber-500" />;
    case "confirmed":
      return <CheckCircle size={16} className="text-emerald-500" />;
    case "blocked":
      return <ShieldOff size={16} className="text-red-500" />;
  }
}

function getRiskBadge(riskLevel: DependencyInstallConfirmationRiskLevel): {
  label: string;
  className: string;
} {
  switch (riskLevel) {
    case "safe":
      return { label: "安全", className: "bg-green-50 text-green-700 border-green-200" };
    case "review":
      return { label: "审查", className: "bg-amber-50 text-amber-700 border-amber-200" };
    case "sensitive":
      return { label: "敏感", className: "bg-orange-50 text-orange-700 border-orange-200" };
    case "blocked":
      return { label: "阻塞", className: "bg-red-50 text-red-700 border-red-200" };
  }
}

function getStateLabel(state: DependencyInstallConfirmationState): string {
  switch (state) {
    case "not_required": return "无需安装";
    case "review_required": return "需要审查";
    case "ready_for_confirmation": return "就绪确认";
    case "confirmed": return "已确认";
    case "blocked": return "已阻塞";
  }
}

function getTargetBadge(target: DependencyInstallTarget): {
  label: string;
  icon: React.ReactNode;
  className: string;
} {
  const icon = <Wrench size={12} />;
  switch (target) {
    case "python":
      return { label: "Python", icon, className: "bg-blue-50 text-blue-700 border-blue-200" };
    case "node":
      return { label: "Node.js", icon, className: "bg-green-50 text-green-700 border-green-200" };
    case "system":
      return { label: "系统", icon, className: "bg-purple-50 text-purple-700 border-purple-200" };
    case "unknown":
      return { label: "未知", icon, className: "bg-zinc-50 text-zinc-600 border-zinc-200" };
  }
}

function getPackageManagerLabel(pm: string): string {
  const map: Record<string, string> = {
    pip: "pip",
    npm: "npm",
    uv: "uv",
    poetry: "poetry",
    unknown: "其他",
  };
  return map[pm] ?? pm;
}

// ── Sub-components ──────────────────────────────────────────────────────────

interface InstallItemRowProps {
  item: DependencyInstallConfirmationItem;
  onToggleConfirm?: (id: string, confirmed: boolean) => void;
}

function InstallItemRow({ item, onToggleConfirm }: InstallItemRowProps) {
  const [expanded, setExpanded] = useState(false);
  const targetBadge = getTargetBadge(item.target);
  const riskBadge = getRiskBadge(item.riskLevel);

  return (
    <div
      className={`rounded-lg border p-3 transition-colors ${
        item.confirmed
          ? "border-emerald-200 bg-emerald-50/50"
          : item.riskLevel === "blocked"
            ? "border-red-200 bg-red-50/50"
            : "border-zinc-200 bg-white"
      }`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {/* Confirmed badge or checkbox */}
          {item.confirmed ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">
              <CheckCircle size={10} />
              已授权
            </span>
          ) : !item.canContinueWithoutInstall && item.riskLevel !== "blocked" ? (
            <input
              type="checkbox"
              checked={item.confirmed}
              onChange={(e) => onToggleConfirm?.(item.id, e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              disabled={item.riskLevel === "blocked"}
            />
          ) : (
            <div className="mt-0.5 h-4 w-4 shrink-0 rounded border border-zinc-200 bg-zinc-50" title="不可用" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                {item.label}
              </span>
              <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${targetBadge.className}`}>
                {targetBadge.icon}
                <span className="ml-0.5">{targetBadge.label}</span>
              </span>
              <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${riskBadge.className}`}>
                {riskBadge.label}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
              <span>{getPackageManagerLabel(item.packageManager)}</span>
              {item.packageName && (
                <>
                  <span aria-hidden="true">·</span>
                  <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[10px]">{item.packageName}</code>
                </>
              )}
              {item.versionSpec && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.versionSpec}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Required / optional badge */}
        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${
            item.required
              ? "border-red-200 bg-red-50 text-red-600"
              : "border-zinc-200 bg-zinc-50 text-zinc-500"
          }`}
        >
          {item.required ? "必需" : "可选"}
        </span>

        {/* Expand toggle */}
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="shrink-0 rounded p-0.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="mt-2 ml-6 space-y-1.5 border-t border-zinc-100 pt-2">
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            <span className="font-medium text-zinc-600">原因：</span>
            {item.reason}
          </p>
          <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <span className="font-medium text-zinc-600">安装目标：</span>
            {targetBadge.label} · {getPackageManagerLabel(item.packageManager)}
          </p>
          <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <span className="font-medium text-zinc-600">风险等级：</span>
            {riskBadge.label}
          </p>
          {item.canContinueWithoutInstall && (
            <p className="text-[11px] text-amber-600">可跳过安装继续预览</p>
          )}
          {!item.canContinueWithoutInstall && item.riskLevel !== "blocked" && (
            <p className="text-[11px] text-amber-600">安装前需要确认授权</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Blocked state banner ─────────────────────────────────────────────────────

function BlockedBanner() {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3">
      <div className="flex items-start gap-2">
        <ShieldAlert size={16} className="mt-0.5 shrink-0 text-red-500" />
        <div>
          <p className="text-sm font-medium text-red-700">存在阻塞性依赖缺失</p>
          <p className="mt-0.5 text-xs leading-relaxed text-red-600">
            请联系管理员或手动安装所需依赖后重试。
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Read-only disclaimer ─────────────────────────────────────────────────────

function ReadOnlyDisclaimer() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-600">
          只读
        </span>
        <span className="text-xs font-medium text-amber-700">只读提示</span>
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
        当前仅请求授权确认。尚未安装任何依赖，不会自动安装。
        后续 Runtime 阶段才会执行实际安装。所有安装操作都需经过 Runtime Gate 审查。
      </p>
    </div>
  );
}

// ── Safe wording banner ──────────────────────────────────────────────────────

function SafeWordingBanner() {
  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
      <div className="flex items-start gap-2">
        <ShieldAlert size={14} className="mt-0.5 shrink-0 text-blue-500" />
        <div className="space-y-1">
          <p className="text-[11px] leading-relaxed text-blue-600">当前仅请求授权</p>
          <p className="text-[11px] leading-relaxed text-blue-600">尚未安装</p>
          <p className="text-[11px] leading-relaxed text-blue-600">不会自动安装</p>
          <p className="text-[11px] leading-relaxed text-blue-600">后续 Runtime 才能安装</p>
          <p className="text-[11px] leading-relaxed text-blue-600">可跳过安装继续预览</p>
        </div>
      </div>
    </div>
  );
}

// ── Summary section ──────────────────────────────────────────────────────────

interface SummaryRowProps {
  label: string;
  value: string;
}

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
        {label}
      </span>
      <span className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
        {value}
      </span>
    </div>
  );
}

// ── Main Panel ───────────────────────────────────────────────────────────────

export interface DependencyInstallConfirmationPanelProps {
  /** The DependencyInstallConfirmation payload */
  payload: DependencyInstallConfirmation;
  /** Called when confirmation state changes */
  onStateChange?: (confirmed: boolean) => void;
}

/**
 * DependencyInstallConfirmationPanel — shows install candidate dependencies
 * and requests user approval. Does NOT install anything.
 */
export function DependencyInstallConfirmationPanel({
  payload,
  onStateChange,
}: DependencyInstallConfirmationPanelProps) {
  const [localItems, setLocalItems] = useState<DependencyInstallConfirmationItem[]>(payload.items);
  const [prevPayloadId, setPrevPayloadId] = useState(payload.id);

  // Sync local state when payload reference changes (React-safe pattern)
  useEffect(() => {
    if (payload.id !== prevPayloadId) {
      setPrevPayloadId(payload.id);
      setLocalItems(payload.items);
    }
  }, [payload.id, payload.items, prevPayloadId]);

  const handleToggleConfirm = useCallback(
    (id: string, confirmed: boolean) => {
      setLocalItems((prev) => {
        const updated = prev.map((item) =>
          item.id === id ? { ...item, confirmed } : item,
        );
        const allRequiredConfirmed = updated
          .filter((item) => item.required && !item.canContinueWithoutInstall)
          .every((item) => item.confirmed);
        onStateChange?.(allRequiredConfirmed);
        return updated;
      });
    },
    [onStateChange],
  );

  // Compute derived state
  const totalItems = localItems.length;
  const confirmedCount = localItems.filter((i) => i.confirmed).length;

  // ── Not required state ──────────────────────────────────────────────────
  if (payload.state === "not_required") {
    return (
      <WodenSection
        title="安装确认"
        icon={getStateIcon(payload.state)}
        bordered
      >
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
          <CheckCircle size={14} />
          <span>无需安装</span>
        </div>
        <div className="flex items-center gap-2 py-2">
          <CheckCircle size={16} className="text-green-500" />
          <span className="text-sm font-medium text-green-700">
            {payload.summary || "无需安装依赖"}
          </span>
        </div>
      </WodenSection>
    );
  }

  // ── Blocked state ──────────────────────────────────────────────────────
  if (payload.state === "blocked") {
    return (
      <WodenSection
        title="安装确认"
        icon={getStateIcon(payload.state)}
        bordered
      >
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
          <ShieldOff size={14} />
          <span>已阻塞</span>
        </div>

        <BlockedBanner />

        {payload.summary && (
          <p className="mt-3 text-xs font-medium text-red-700">{payload.summary}</p>
        )}

        <div className="mt-3 space-y-2">
          {localItems.map((item) => (
            <InstallItemRow key={item.id} item={item} />
          ))}
        </div>

        {payload.readOnly && (
          <div className="mt-3">
            <ReadOnlyDisclaimer />
          </div>
        )}
      </WodenSection>
    );
  }

  // ── Review required / ready / confirmed state ───────────────────────────
  return (
    <WodenSection
      title="安装确认"
      icon={getStateIcon(payload.state)}
      bordered
    >
      {/* State label */}
      <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        {getStateIcon(payload.state)}
        <span>{getStateLabel(payload.state)}</span>
      </div>

      {/* Safe wording banner */}
      <SafeWordingBanner />

      {/* Read-only disclaimer */}
      {payload.readOnly && (
        <div className="mt-3">
          <ReadOnlyDisclaimer />
        </div>
      )}

      {/* Dependencies section heading */}
      <div className="mt-3 flex items-center gap-2">
        <Wrench size={14} className="text-zinc-500" />
        <span className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>依赖候选项</span>
      </div>

      {/* Summary stats */}
      <div className="mt-2 rounded-lg border border-zinc-100 bg-zinc-50/50 px-3 py-2">
        <p className="text-xs font-medium leading-relaxed" style={{ color: "var(--text-primary)" }}>
          {payload.summary}
        </p>
        <div className="mt-1 space-y-0">
          <SummaryRow label="依赖项总数" value={`${totalItems}`} />
          <SummaryRow label="已确认" value={`${confirmedCount} / ${totalItems}`} />
          {payload.requiresExplicitConfirmation && (
            <SummaryRow label="需显式确认" value="是" />
          )}
        </div>
      </div>

      {/* Item list */}
      {localItems.length > 0 && (
        <div className="mt-3 space-y-2">
          {localItems.map((item) => (
            <InstallItemRow
              key={item.id}
              item={item}
              onToggleConfirm={handleToggleConfirm}
            />
          ))}
        </div>
      )}

      {/* Confirmation completed banner */}
      {payload.state === "confirmed" && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
          <CheckCircle size={16} className="text-emerald-500" />
          <span className="text-xs font-medium text-emerald-700">
            用户已确认安装意向。实际安装将在后续 Runtime 阶段执行。
          </span>
        </div>
      )}
    </WodenSection>
  );
}

export default DependencyInstallConfirmationPanel;