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
    <WodenCard compact>
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold" style={{ color: "var(--text-secondary)" }}>
          <Cpu size={13} />
          环境预检
        </div>
        <div className="space-y-1.5">
          {[
            { label: "Python 环境", ok: true },
            { label: "依赖检查", ok: true },
            { label: "权限验证", ok: true },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2 text-xs">
              <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                item.ok ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
              }`}>
                {item.ok ? "✓" : "!"}
              </span>
              <span style={{ color: "var(--text-primary)" }}>{item.label}</span>
              <span className="text-[10px]" style={{ color: "var(--text-secondary)" }}>
                {item.ok ? "通过" : "未检查"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </WodenCard>
  );
}

// ── Interactive input hint ──────────────────────────────────────────────────

function InteractiveHint() {
  return (
    <WodenCard compact>
      <div className="flex items-start gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
        <FileText size={13} className="mt-0.5 shrink-0" />
        <span>输入提示内容后点击「预览操作」，AI 将根据你的输入生成结果。</span>
      </div>
    </WodenCard>
  );
}

// ── File pipeline hint ─────────────────────────────────────────────────────

function FilePipelineHint() {
  return (
    <WodenCard compact>
      <div className="flex items-start gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
        <FolderOpen size={13} className="mt-0.5 shrink-0" />
        <span>选择文件或文件夹后点击「预览操作」，查看 Runtime 预览并确认后执行。</span>
      </div>
    </WodenCard>
  );
}

// ── Hybrid hint ────────────────────────────────────────────────────────────

function HybridHint() {
  return (
    <WodenCard compact>
      <div className="flex items-start gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
        <AlertTriangle size={13} className="mt-0.5 shrink-0 text-purple-500" />
        <span>提供文件/知识引用和指令描述后点击「预览操作」，AI 将结合文件内容生成结果。</span>
      </div>
    </WodenCard>
  );
}

// ── Launcher hint ──────────────────────────────────────────────────────────

function LauncherHint() {
  return (
    <WodenCard compact>
      <div className="flex items-start gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
        <Terminal size={13} className="mt-0.5 shrink-0" />
        <span>确认环境预检通过后，点击「预览操作」查看启动详情并确认。</span>
      </div>
    </WodenCard>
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
  return (
    <div className="space-y-4">
      {/* Pattern-specific hint */}
      {pattern === "interactive" && <InteractiveHint />}
      {pattern === "file_pipeline" && <FilePipelineHint />}
      {pattern === "hybrid" && <HybridHint />}
      {pattern === "launcher" && <LauncherHint />}

      {/* Launcher gets a precheck card above the form */}
      {pattern === "launcher" && <LauncherPrecheckCard />}

      {/* Generic form renders the schema-defined fields */}
      <GenericSkillForm
        skill={skill}
        executing={executing}
        error={error}
        onSubmit={onSubmit}
      />
    </div>
  );
}