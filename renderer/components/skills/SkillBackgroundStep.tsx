import type { ReactNode } from "react";
import type { FrameworkMode, SkillFormState } from "./skillPromptBuilder";
import { backgroundFields } from "./skillPromptBuilder";
import { Button } from "../ui/button";

interface SkillBackgroundStepProps {
  mode: FrameworkMode;
  background: SkillFormState;
  onBackgroundChange: (fieldId: string, value: string) => void;
  onContinue: () => void;
  header: ReactNode;
}

export function SkillBackgroundStep({
  mode,
  background,
  onBackgroundChange,
  onContinue,
  header,
}: SkillBackgroundStepProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {header}
      <main style={{ flex: 1, minWidth: 0, overflowY: "auto", overflowX: "hidden", padding: "32px" }}>
        <div style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
          <section className="rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-6 shadow-sm" style={{ width: "100%", minWidth: 0, boxSizing: "border-box" }}>
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">项目背景</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">先把上下文说清楚，后续章节 AI 分析会自动携带这些信息。</p>
            <div className="mt-5 grid gap-4">
              {backgroundFields(mode).map((field) => (
                <label key={field.id} className="grid gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {field.label}
                    {field.required && <span className="text-[var(--accent)]"> *</span>}
                  </span>
                  <textarea
                    className="min-h-24 w-full min-w-0 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-sm leading-6 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                    value={(background as Record<string, string>)[field.id] ?? ""}
                    onChange={(event) => onBackgroundChange(field.id, event.target.value)}
                    placeholder={field.placeholder}
                  />
                </label>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="primary" onClick={onContinue}>进入章节 →</Button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}