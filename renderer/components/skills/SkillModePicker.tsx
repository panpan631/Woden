import type { FrameworkMode } from "./skillPromptBuilder";

interface SkillModePickerProps {
  onChooseMode: (mode: FrameworkMode) => void;
}

export function SkillModePicker({ onChooseMode }: SkillModePickerProps) {
  return (
    <div className="flex h-full items-center justify-center bg-[var(--content-bg)] p-8">
      <div className="grid w-full gap-4 sm:grid-cols-2">
        <button
          className="rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-8 text-left shadow-sm transition hover:bg-[var(--sidebar-hover)]"
          onClick={() => onChooseMode("build")}
        >
          <div className="text-3xl">🏗️</div>
          <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">构建模式</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">从 0 到 1 构建产品，梳理定位、商业模式、需求、路线图和增长路径。</p>
        </button>
        <button
          className="rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-8 text-left shadow-sm transition hover:bg-[var(--sidebar-hover)]"
          onClick={() => onChooseMode("analyze")}
        >
          <div className="text-3xl">🔍</div>
          <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">分析模式</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">对现有产品深度分析，拆解用户、商业模式、竞争、增长和机会风险。</p>
        </button>
      </div>
    </div>
  );
}