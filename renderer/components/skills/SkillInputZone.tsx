/**
 * SkillInputZone — Pattern-aware input zone for Skill details
 *
 * Renders different input areas depending on the Runtime Pattern:
 * - interactive:  text input / prompt area
 * - file_pipeline: file/folder input area
 * - hybrid:       file/knowledge + instruction text area
 * - launcher:     status card + environment precheck
 *
 * Renderer-only — no IPC, no Runtime execution.
 * Reuses GenericSkillForm for field rendering.
 */
import { AlertTriangle, FileText, FolderOpen, Terminal, Cpu } from "lucide-react";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { GenericSkillForm, type SkillFormValues } from "./GenericSkillForm";
import { WodenCard } from "../ui/woden-card";

export interface SkillInputZoneProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  executing: boolean;
  error: string | null;
  onSubmit: (values: SkillFormValues) => void;
}

// ── Launcher status card (placeholder) ──────────────────────────────────────

function LauncherPrecheckCard() {
  return (
    <WodenCard compact className="bg-zinc-50">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
          <Cpu size={12} />
          环境预检
        </div>
        <div className="space-y-1">
          {[
            { label: "Python 环境", ok: true },
            { label: "依赖检查", ok: true },
            { label: "权限验证", ok: true },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5 text-xs text-zinc-600">
              <span
                className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-bold ${
                  item.ok ? "bg-green-100 text-green-600" : "bg-amber-100 text-amber-600"
                }`}
              >
                {item.ok ? "✓" : "!"}
              </span>
              <span>{item.label}</span>
              <span className="text-[10px] text-zinc-400">
                {item.ok ? "通过" : "未检查"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </WodenCard>
  );
}

// ── Pattern-specific hints (compact, flat) ──────────────────────────────────

function HintLine({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-1.5 text-xs text-zinc-400 leading-relaxed">
      <span className="mt-0.5 shrink-0 text-zinc-300">{icon}</span>
      <span>{children}</span>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function SkillInputZone({
  skill,
  pattern,
  executing,
  error,
  onSubmit,
}: SkillInputZoneProps) {
  // ── Workspace pattern: custom button labels ────────────────────────────
  const isFilePipeline = pattern === "file_pipeline";

  return (
    <div className="space-y-3">
      {/* Pattern-specific hint — flat text, no card wrapper */}
      {pattern === "interactive" && (
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <HintLine icon={<FileText size={12} />}>
            输入提示内容后点击「预览操作」，AI 将根据你的输入生成结果。
          </HintLine>
        </div>
      )}
      {pattern === "file_pipeline" && (
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <HintLine icon={<FolderOpen size={12} />}>
            选择输入文件/文件夹，配置输出保存位置，生成受控 Runtime 请求。
          </HintLine>
        </div>
      )}
      {pattern === "hybrid" && (
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <HintLine icon={<AlertTriangle size={12} />}>
            提供文件/知识引用和指令描述后点击「预览操作」，AI 将结合文件内容生成结果。
          </HintLine>
        </div>
      )}
      {pattern === "launcher" && (
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <HintLine icon={<Terminal size={12} />}>
            确认环境预检通过后，点击「预览操作」查看启动详情并确认。
          </HintLine>
        </div>
      )}

      {/* Launcher gets a precheck card above the form */}
      {pattern === "launcher" && <LauncherPrecheckCard />}

      {/* Generic form renders the schema-defined fields */}
      <GenericSkillForm
        skill={skill}
        executing={executing}
        error={error}
        onSubmit={onSubmit}
        submitLabel={isFilePipeline ? "生成 Runtime 请求" : undefined}
        submitLoadingLabel={isFilePipeline ? "生成中…" : undefined}
        footerHint={isFilePipeline ? "仅生成受控 Runtime 请求，不绕过 Runtime Gate" : undefined}
      />
    </div>
  );
}