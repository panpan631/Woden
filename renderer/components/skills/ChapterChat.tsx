import { useState, useCallback } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import type { FormStep } from "../../../shared/skills/types";
import { Button } from "../ui/button";

interface ChapterChatProps {
  step: FormStep;
  projectName: string;
  mode: string;
  /** Map of fieldId → current value for the fields in this chapter */
  fieldValues: Record<string, string>;
  hasApiKey: boolean;
  checkingKey: boolean;
  onApplyToField: (fieldId: string, content: string) => void;
}

/**
 * Per-chapter AI dialog — one instance per chapter card.
 * Manages its own conversation history, input, and loading state.
 * ≤200 lines.
 */
export function ChapterChat({
  step,
  projectName,
  mode,
  fieldValues,
  hasApiKey,
  checkingKey,
  onApplyToField,
}: ChapterChatProps) {
  const [history, setHistory] = useState<Array<{ role: "user" | "ai"; text: string }>>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const buildSystemPrompt = useCallback(() => {
    const fieldsContent = step.fields
      .map((f) => `${f.label}：${fieldValues[f.id] || "(未填写)"}`)
      .join("\n");
    return (
      `你是资深产品经理顾问，正在帮助用户完善产品思考框架的【${step.label}】章节。\n\n` +
      `项目：${projectName}\n` +
      `模式：${mode}\n\n` +
      `用户当前填写内容：\n${fieldsContent}\n\n` +
      `请针对用户的问题给出专业、具体的建议。\n` +
      `语言：简体中文。`
    );
  }, [step, projectName, mode, fieldValues]);

  const sendQuestion = useCallback(async () => {
    const q = input.trim();
    if (!q || !hasApiKey || checkingKey || loading) return;

    setLoading(true);
    setInput("");
    setHistory((prev) => [...prev, { role: "user" as const, text: q }]);

    try {
      const systemPrompt = buildSystemPrompt();
      const response = await window.workspace.ai.ask(q, systemPrompt);
      setHistory((prev) => [...prev, { role: "ai" as const, text: response }]);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "AI 请求失败";
      setHistory((prev) => [...prev, { role: "ai" as const, text: `❌ ${errMsg}` }]);
    } finally {
      setLoading(false);
    }
  }, [input, hasApiKey, checkingKey, loading, buildSystemPrompt]);

  const latestAi = history.length > 0 && history[history.length - 1].role === "ai"
    ? history[history.length - 1].text
    : null;

  return (
    <div className="mt-6 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4">
      <p className="mb-3 text-xs font-medium text-[var(--text-primary)]">
        💬 本章节 AI 对话
      </p>

      {/* ── Conversation history ── */}
      {history.length > 0 && (
        <div className="mb-3 grid max-h-60 gap-2 overflow-y-auto">
          {history.map((msg, mi) => (
            <div
              key={mi}
              className={`rounded-lg px-3 py-2 text-sm leading-6 ${
                msg.role === "user"
                  ? "ml-8 bg-[var(--btn-secondary-bg)] text-[var(--text-primary)]"
                  : "mr-8 border border-[var(--card-border)] bg-[var(--code-bg)] text-[var(--text-primary)]"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-medium text-[var(--text-secondary)]">
                  {msg.role === "user" ? "你" : "AI"}
                  {msg.role === "ai" && (
                    <span className="ml-1 text-[10px] text-[var(--text-muted)]">
                      {new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </span>
                {msg.role === "ai" && (
                  <button
                    className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    onClick={() => navigator.clipboard.writeText(msg.text)}
                    title="复制"
                  >
                    📋
                  </button>
                )}
              </div>
              <p className="whitespace-pre-wrap">{msg.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Input + Send ── */}
      <div className="flex items-start gap-2">
        <textarea
          className="min-h-[80px] w-full resize-y rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-sm leading-6 text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`针对「${step.label}」提问...`}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendQuestion();
            }
          }}
        />
        <Button
          size="sm"
          className="mt-0 shrink-0"
          onClick={() => void sendQuestion()}
          disabled={!hasApiKey || loading || !input.trim()}
        >
          {loading ? <RefreshCw size={13} className="animate-spin" /> : <Sparkles size={13} />}
          提问
        </Button>
      </div>

      {/* ── Latest AI answer with apply buttons ── */}
      {latestAi && !loading && (
        <div className="mt-3 rounded-lg border border-[var(--card-border)] bg-[var(--code-bg)] p-3">
          <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">
            {latestAi}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {step.fields.map((field) => (
              <Button
                key={field.id}
                size="sm"
                onClick={() => onApplyToField(field.id, latestAi)}
              >
                应用到{field.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
