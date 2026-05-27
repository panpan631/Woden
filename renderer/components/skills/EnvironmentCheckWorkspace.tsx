/**
 * EnvironmentCheckWorkspace — dedicated workspace for the environment_check Skill.
 *
 * Category: Runtime 工具
 * Purpose: Check installed dev tools (python, node, git, ffmpeg).
 *
 * Authority constraints:
 *   - checks run in main process only (constrained execFile)
 *   - renderer only invokes safe IPC (skill:environmentCheck)
 *   - no install / repair / pip / npm / shell / freeform command
 *
 * UX constraints (Runtime Workspace UI Rules v0):
 *   - left = primary operation area (58% width)
 *   - right = status/result (42% width)
 *   - long fields = full row
 *   - primary button = visually dominant (emerald, full width, tall)
 *   - safety details = collapsed (when applicable)
 *   - neutral workspace style (white/zinc palette)
 *
 * Guidance cards (v0 → v1 improvement):
 *   - When all tools installed → compact success view, no install guidance
 *   - When tools missing → "缺失工具安装指引" section with per-tool cards
 *   - Each card: tool name, purpose, install method, official download,
 *     China-friendly mirror/tutorial, post-install steps
 *   - Global note: "Woden 不会自动安装工具。请按需手动安装后重新检查。"
 *   - URLs are rendered as plain copyable text (no openExternal API in renderer)
 */

import { useCallback, useState } from "react";
import { ArrowLeft, Check, X, Monitor, Loader2, RefreshCw, AlertTriangle, Info, ExternalLink } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import { environmentToolInstallGuidance } from "../../../shared/environmentToolInstallGuidance";
import type { ToolInstallGuidance } from "../../../shared/environmentToolInstallGuidance";

// ── Types ───────────────────────────────────────────────────────────────────

interface EnvironmentCheckItem {
  tool: string;
  command: string;
  status: "installed" | "missing" | "error";
  version?: string;
  note?: string;
}

interface EnvironmentCheckResult {
  items: EnvironmentCheckItem[];
  summary: string;
  checkedAt: string;
}

interface EnvironmentCheckWorkspaceProps {
  skill: HubSkillDefinition;
  onBack: () => void;
}

// ── Single tool status row ──────────────────────────────────────────────────

function ToolStatusRow({ item }: { item: EnvironmentCheckItem }) {
  const isInstalled = item.status === "installed";
  const isMissing = item.status === "missing";

  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        {/* Status icon */}
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            isInstalled
              ? "bg-emerald-100 text-emerald-600"
              : isMissing
              ? "bg-red-100 text-red-500"
              : "bg-amber-100 text-amber-500"
          }`}
        >
          {isInstalled ? (
            <Check size={13} />
          ) : isMissing ? (
            <X size={13} />
          ) : (
            <AlertTriangle size={13} />
          )}
        </span>

        {/* Tool info */}
        <div>
          <p className="text-sm font-semibold text-zinc-800">{item.tool}</p>
          <p className="text-[10px] text-zinc-400">
            {item.command} {item.version ? `v${item.version}` : ""}
          </p>
        </div>
      </div>

      {/* Status badge */}
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
          isInstalled
            ? "bg-emerald-50 text-emerald-600"
            : isMissing
            ? "bg-red-50 text-red-500"
            : "bg-amber-50 text-amber-600"
        }`}
      >
        {isInstalled ? "已安装" : isMissing ? "未安装" : "错误"}
      </span>
    </div>
  );
}

// ── Status summary card ─────────────────────────────────────────────────────

function StatusSummary({ items }: { items: EnvironmentCheckItem[] }) {
  const installed = items.filter((i) => i.status === "installed").length;
  const missing = items.filter((i) => i.status === "missing").length;
  const errors = items.filter((i) => i.status === "error").length;
  const total = items.length;

  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-600">检查结果</span>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1 text-emerald-600">
            <Check size={10} />
            {installed}/{total}
          </span>
          {missing > 0 && (
            <span className="flex items-center gap-1 text-red-500">
              <X size={10} />
              {missing} 缺失
            </span>
          )}
          {errors > 0 && (
            <span className="flex items-center gap-1 text-amber-500">
              <AlertTriangle size={10} />
              {errors} 错误
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Guidance card for a single missing tool ────────────────────────────────

function MissingToolGuidanceCard({
  toolName,
  guidance,
}: {
  toolName: string;
  guidance: ToolInstallGuidance;
}) {
  return (
    <div className="rounded-lg border border-amber-200 bg-white px-4 py-3.5">
      {/* Tool name */}
      <p className="text-sm font-bold text-zinc-800 mb-2">{guidance.name}</p>

      <div className="space-y-2 text-[11px] text-zinc-600">
        {/* 用途 */}
        <div>
          <span className="font-semibold text-zinc-700">用途：</span>
          {guidance.purpose}
        </div>

        {/* 推荐安装方式 */}
        <div>
          <span className="font-semibold text-zinc-700">推荐安装方式：</span>
          {guidance.recommendedInstall}
        </div>

        {/* 官方下载 — plain copyable text */}
        <div>
          <span className="font-semibold text-zinc-700">官方下载：</span>
          <span className="text-amber-700 select-all">{guidance.officialUrl}</span>
        </div>

        {/* 国内可用方案 */}
        <div>
          <span className="font-semibold text-zinc-700">国内可用方案：</span>
          <span className="text-amber-700">{guidance.chinaFriendly}</span>
        </div>

        {/* 安装后操作 */}
        <div className="mt-1.5 pt-1.5 border-t border-amber-100">
          <span className="font-semibold text-zinc-700">安装后操作：</span>
          <ol className="list-decimal list-inside mt-0.5 space-y-0.5 text-zinc-500">
            <li>重启 Woden</li>
            <li>点击「重新检查」</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

// ── Guidance section for missing tools ─────────────────────────────────────

function MissingToolGuidance({ items }: { items: EnvironmentCheckItem[] }) {
  const missingItems = items.filter((i) => i.status === "missing");
  if (missingItems.length === 0) return null;

  return (
    <div className="space-y-3">
      {/* Section header */}
      <div className="flex items-center gap-1.5">
        <Info size={12} className="text-amber-600" />
        <span className="text-[11px] font-bold text-amber-700">缺失工具安装指引</span>
      </div>

      {/* Per-tool guidance cards */}
      <div className="space-y-2.5">
        {missingItems.map((item) => {
          const guidance = environmentToolInstallGuidance[item.tool];
          if (!guidance) {
            // Fallback for unknown tool
            return (
              <div key={item.tool} className="rounded-lg border border-amber-200 bg-white px-4 py-3.5">
                <p className="text-sm font-bold text-zinc-800 mb-1">{item.tool}</p>
                <p className="text-[11px] text-zinc-500">
                  请访问官方网站下载安装：<span className="select-all text-amber-700">https://{item.tool.toLowerCase()}.org</span>
                </p>
                <div className="mt-1.5 pt-1.5 border-t border-amber-100">
                  <span className="text-[11px] font-semibold text-zinc-700">安装后操作：</span>
                  <ol className="list-decimal list-inside mt-0.5 text-[11px] text-zinc-500">
                    <li>重启 Woden</li>
                    <li>点击「重新检查」</li>
                  </ol>
                </div>
              </div>
            );
          }
          return <MissingToolGuidanceCard key={item.tool} toolName={item.tool} guidance={guidance} />;
        })}
      </div>

      {/* Global note — Woden does not auto-install */}
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
        <p className="flex items-center gap-1.5 text-[10px] text-zinc-500">
          <Info size={10} className="shrink-0" />
          Woden 不会自动安装工具。请按需手动安装后重新检查。
        </p>
      </div>
    </div>
  );
}

// ── Main workspace ──────────────────────────────────────────────────────────

/**
 * EnvironmentCheckWorkspace — full workspace for checking installed dev tools.
 *
 * Authority:
 *   - Invokes only the safe IPC bridge (skill:environmentCheck)
 *   - Main process owns all actual environment checks (constrained execFile)
 *   - Renderer displays results — zero execution authority
 *   - No install / repair / pip / npm / shell / freeform command
 */
export function EnvironmentCheckWorkspace({
  skill,
  onBack,
}: EnvironmentCheckWorkspaceProps) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EnvironmentCheckResult | null>(null);
  const [checkedOnce, setCheckedOnce] = useState(false);

  const handleCheck = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await window.workspace.skills.environmentCheck();
      setResult(res as EnvironmentCheckResult);
      setCheckedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "环境检查失败");
    } finally {
      setChecking(false);
    }
  }, []);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Identity strip */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回技能中心"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
              <Monitor size={14} className="text-zinc-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900">{skill.name}</p>
              <p className="text-[11px] text-zinc-400">{skill.description}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Two-column workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Primary operation area */}
        <div className="w-[58%] shrink-0 overflow-y-auto border-r border-zinc-100 p-5">
          <span className="mb-3 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            操作区
          </span>

          <Card>
            <CardContent className="space-y-4 p-5">
              {/* Info card */}
              <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <p className="text-[11px] font-semibold text-zinc-500">检查范围</p>
                <ul className="mt-1 space-y-0.5">
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    Python
                  </li>
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    Node.js
                  </li>
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    Git
                  </li>
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    FFmpeg
                  </li>
                </ul>
              </div>

              {/* Guidance */}
              <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  此检查仅读取工具版本信息，不会安装或修改任何系统文件。
                  所有检查在主进程中执行（受限 execFile），渲染器无权执行命令。
                </p>
              </div>

              {/* Primary button — visually dominant */}
              <button
                type="button"
                onClick={handleCheck}
                disabled={checking}
                className="flex w-full items-center justify-center rounded-lg bg-emerald-600 h-12 text-sm font-bold text-white shadow-md transition-all hover:bg-emerald-700 hover:shadow-lg active:bg-emerald-800 active:shadow-sm disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none"
              >
                {checking ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    检查中…
                  </>
                ) : (
                  <>
                    <RefreshCw size={16} className="mr-2" />
                    {checkedOnce ? "重新检查" : "开始检查"}
                  </>
                )}
              </button>

              {/* Error display */}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {error}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Result area */}
        <div className="w-[42%] shrink-0 space-y-2 overflow-y-auto p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            检查结果
          </span>

          {!result && !checkedOnce && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Monitor size={12} className="text-zinc-500" />
                <p className="text-xs font-semibold text-zinc-600">点击「开始检查」运行环境检测</p>
              </div>
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                检查将安全查询系统中已安装的开发工具版本。
                所有检查在主进程中执行，渲染器仅显示结果。
              </p>
            </div>
          )}

          {checking && !result && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-center gap-2">
                <Loader2 size={14} className="animate-spin text-emerald-500" />
                <span className="text-xs text-zinc-500">正在检查工具环境…</span>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              {/* Summary */}
              <StatusSummary items={result.items} />

              {/* Timestamp */}
              <div className="text-[10px] text-zinc-400">
                检查时间: {new Date(result.checkedAt).toLocaleString()}
              </div>

              {/* Tool status rows */}
              <div className="space-y-2">
                {result.items.map((item) => (
                  <ToolStatusRow key={item.tool} item={item} />
                ))}
              </div>

              {/* Missing tool guidance — includes per-tool cards + global note */}
              <MissingToolGuidance items={result.items} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}