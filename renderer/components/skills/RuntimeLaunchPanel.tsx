/**
 * RuntimeLaunchPanel — Renderer UI for the Launch Panel (Runtime Launch v0).
 *
 * Displays a modal with:
 * - Skill name
 * - What this Skill will do
 * - Required tools
 * - Required permissions
 * - Forbidden actions
 * - Input preview fields if available
 * - Output behavior if available
 * - Safety notice
 *
 * Runtime Gate preview section:
 * "运行前请确认"
 * - 会读取什么
 * - 会生成什么
 * - 不会做什么
 * - 需要哪些工具
 * - 当前不会自动安装任何东西
 *
 * Buttons:
 * - 取消
 * - 确认运行 (for v0, shows "执行功能尚未开放，下一阶段接入 Runtime。")
 *
 * Renderer-only — no IPC, no execution authority.
 * Uses plain Chinese, no protocol terms.
 */

import { useCallback } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  Info,
  Shield,
  TerminalSquare,
  X,
} from "lucide-react";
import type { LaunchPanelData } from "../../../shared/skills/launchTypes";

// ── Props ───────────────────────────────────────────────────────────────────

export interface RuntimeLaunchPanelProps {
  /** Panel data derived from the Skill definition */
  data: LaunchPanelData;
  /** Called when the panel is dismissed (cancel or close) */
  onCancel: () => void;
  /** Called when user clicks confirm */
  onConfirm: () => void;
}

// ── Sub-components ──────────────────────────────────────────────────────────

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function Section({ icon, title, children }: SectionProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-zinc-500 shrink-0">{icon}</span>
        <h4 className="text-xs font-semibold text-zinc-800">{title}</h4>
      </div>
      <div className="pl-5">{children}</div>
    </div>
  );
}

interface ToolTagProps {
  name: string;
}

function ToolTag({ name }: ToolTagProps) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
      <TerminalSquare size={11} className="text-zinc-400" />
      {name}
    </span>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

export function RuntimeLaunchPanel({
  data,
  onCancel,
  onConfirm,
}: RuntimeLaunchPanelProps) {
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        onCancel();
      }
    },
    [onCancel],
  );

  const handleConfirm = useCallback(() => {
    onConfirm();
  }, [onConfirm]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-label={`启动确认：${data.name}`}
    >
      <div className="mx-4 w-full max-w-lg rounded-2xl border border-zinc-200 bg-white shadow-xl">
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Shield size={16} className="text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900">
              启动预览
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="关闭"
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X size={14} />
          </button>
        </div>

        {/* ── Body ───────────────────────────────────────────────────────── */}
        <div className="max-h-[60vh] space-y-4 overflow-y-auto px-5 py-4">
          {/* Skill name & description */}
          <div>
            <h3 className="text-base font-bold text-zinc-900">{data.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {data.description}
            </p>
          </div>

          {/* ── What this Skill will do ── */}
          <Section icon={<Info size={13} />} title="此技能将">
            <p className="text-xs text-zinc-600">
              {data.description}
            </p>
          </Section>

          {/* ── Required tools ── */}
          {data.requiredTools.length > 0 && (
            <Section icon={<TerminalSquare size={13} />} title="需要的工具">
              <div className="flex flex-wrap gap-1.5">
                {data.requiredTools.map((tool) => (
                  <ToolTag key={tool} name={tool} />
                ))}
              </div>
            </Section>
          )}

          {/* ── Required permissions ── */}
          <Section icon={<Eye size={13} />} title="需要的权限">
            <ul className="space-y-0.5">
              {data.requiredPermissions.map((perm, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-xs text-zinc-600">
                  <span className="mt-0.5 text-zinc-400">•</span>
                  {perm}
                </li>
              ))}
            </ul>
          </Section>

          {/* ── Forbidden actions ── */}
          <Section icon={<AlertTriangle size={13} />} title="不会做的事情">
            <ul className="space-y-0.5">
              {data.forbiddenActions.map((action, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-xs text-zinc-500">
                  <X size={11} className="mt-0.5 shrink-0 text-zinc-300" />
                  {action}
                </li>
              ))}
            </ul>
          </Section>

          {/* ── Input fields preview ── */}
          {data.inputFields && data.inputFields.length > 0 && (
            <Section icon={<FileText size={13} />} title="输入字段预览">
              <div className="space-y-1">
                {data.inputFields.map((field, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-zinc-700">
                      {field.label}
                    </span>
                    <span className="text-zinc-400">
                      （{field.type}
                      {field.required ? "，必填" : "，可选"}）
                    </span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* ── Output behavior ── */}
          {data.outputInfo && (
            <Section icon={<CheckCircle2 size={13} />} title="输出行为">
              <p className="text-xs text-zinc-600">{data.outputInfo.description}</p>
              <p className="text-[11px] text-zinc-400">
                输出格式：{data.outputInfo.format}
              </p>
            </Section>
          )}

          {/* ── Safety notice ── */}
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
            <div className="flex items-start gap-2">
              <Shield size={14} className="mt-0.5 shrink-0 text-amber-600" />
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-amber-800">安全提示</p>
                <p className="text-[11px] text-amber-700">
                  当前为预览阶段，不会真正执行任何操作。
                  请确认技能信息无误后再继续。
                </p>
              </div>
            </div>
          </div>

          {/* ── Runtime Gate Preview ── */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-3">
            <div className="flex items-center gap-1.5 mb-2">
              <Shield size={13} className="text-emerald-600" />
              <h4 className="text-xs font-semibold text-zinc-800">
                运行前请确认
              </h4>
            </div>
            <div className="space-y-1.5 text-[11px] text-zinc-600">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 text-zinc-400">•</span>
                <span><strong>会读取什么：</strong>根据技能的输入设置读取指定的文件或内容</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 text-zinc-400">•</span>
                <span><strong>会生成什么：</strong>按照技能的输出格式生成结果</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 text-zinc-400">•</span>
                <span><strong>不会做什么：</strong>不会自动安装任何软件或依赖，不会修改系统设置</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 text-zinc-400">•</span>
                <span><strong>需要哪些工具：</strong>{data.requiredTools.length > 0 ? data.requiredTools.join("、") : "无需额外工具"}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 text-zinc-400">•</span>
                <span><strong>当前不会自动安装任何东西</strong></span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-100 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            确认运行
          </button>
        </div>
      </div>
    </div>
  );
}