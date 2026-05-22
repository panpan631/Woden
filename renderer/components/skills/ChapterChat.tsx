import { useState, useCallback, useRef, useEffect } from "react";
import { RefreshCw, Send, ClipboardCopy, Check, Sparkles } from "lucide-react";
import type { FormStep } from "../../../shared/skills/types";
import { MarkdownRenderer } from "../ai/MarkdownRenderer";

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

interface HistoryMessage {
  role: "user" | "ai";
  text: string;
  timestamp: number;
}

/**
 * Per-chapter AI dialog — one instance per chapter card.
 * Visually synchronized with AI Workspace chat:
 * - No avatars
 * - User messages right-aligned, assistant left-aligned
 * - MarkdownRenderer for AI responses
 * - Composer: border-t container, paperclip-style layout, no textarea border, no blue focus outline
 * - Footer actions: copy on hover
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
  const [history, setHistory] = useState<HistoryMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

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
    setHistory((prev) => [...prev, { role: "user" as const, text: q, timestamp: Date.now() }]);

    try {
      const systemPrompt = buildSystemPrompt();
      const response = await window.workspace.ai.ask(q, systemPrompt);
      setHistory((prev) => [...prev, { role: "ai" as const, text: response, timestamp: Date.now() }]);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "AI 请求失败";
      setHistory((prev) => [...prev, { role: "ai" as const, text: `❌ ${errMsg}`, timestamp: Date.now() }]);
    } finally {
      setLoading(false);
    }
  }, [input, hasApiKey, checkingKey, loading, buildSystemPrompt]);

  const handleCopyMessage = useCallback(async (idx: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      // clipboard may not be available
    }
  }, []);

  const formatTime = useCallback((ts: number) => {
    return new Date(ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }, []);

  const latestAi = history.length > 0 && history[history.length - 1].role === "ai"
    ? history[history.length - 1].text
    : null;

  return (
    <div
      ref={rootRef}
      className="mt-6 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] flex flex-col overflow-hidden relative"
    >
      {/* Conversation history — matching Workspace message list style */}
      {history.length > 0 && (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 max-h-[320px]">
          {history.map((msg, mi) => (
            <div
              key={mi}
              className={`group ${
                msg.role === "user" ? "flex justify-end" : "flex justify-start"
              }`}
            >
              <div
                className={
                  msg.role === "user"
                    ? "max-w-[80%] bg-[var(--sidebar-active)] text-[var(--text-primary)] rounded-2xl rounded-br-md px-4 py-2.5"
                    : "max-w-[85%] text-[var(--text-primary)]"
                }
              >
                {msg.role === "user" ? (
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                ) : (
                  <MarkdownRenderer content={msg.text} />
                )}

                {/* Footer: timestamp + copy — matching Workspace muted footer style */}
                <div className="flex items-center gap-2 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                  <p className="text-[10px] text-[var(--text-secondary)]">
                    {formatTime(msg.timestamp)}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(mi, msg.text)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-transparent border-none p-0 cursor-pointer"
                    title="复制"
                  >
                    {copiedIdx === mi ? (
                      <span className="flex items-center gap-1 text-green-600">
                        <Check size={11} />
                        已复制
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <ClipboardCopy size={11} />
                        复制
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {loading && (
            <div className="flex justify-start">
              <div className="text-sm text-[var(--text-secondary)] flex items-center gap-2">
                <RefreshCw size={13} className="animate-spin" />
                AI 正在思考…
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty state — matching Workspace style */}
      {history.length === 0 && !loading && (
        <div className="flex items-center justify-center py-8 px-4">
          <p className="text-xs text-[var(--text-secondary)]">
            在下方输入问题，AI 将针对「{step.label}」章节提供建议
          </p>
        </div>
      )}

      {/* ── Composer — matching Workspace composer style ── */}
      <div className="border-t border-[var(--card-border)] px-3 py-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入问题..."
            rows={1}
            className="flex-1 resize-none text-sm bg-transparent outline-none border-0 shadow-none appearance-none text-[var(--text-primary)] placeholder:text-[#9ca3af] min-h-[24px] max-h-[120px] py-0.5 focus:outline-none focus:ring-0 focus-visible:ring-0"
            style={{ fieldSizing: "content" }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendQuestion();
              }
            }}
          />
          {loading ? (
            <button
              type="button"
              disabled
              className="shrink-0 rounded-lg p-1.5 text-[var(--text-muted)]"
              title="生成中"
            >
              <RefreshCw size={16} className="animate-spin" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void sendQuestion()}
              disabled={!hasApiKey || loading || !input.trim()}
              className="shrink-0 rounded-lg p-1.5 transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] disabled:text-[#d1d5db] disabled:cursor-not-allowed disabled:hover:bg-transparent"
              title="发送"
            >
              <Send size={16} />
            </button>
          )}
        </div>
      </div>

      {/* ── Latest AI answer apply buttons (ChapterChat-specific) ── */}
      {latestAi && !loading && step.fields.length > 0 && (
        <div className="border-t border-[var(--card-border)] px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {step.fields.map((field) => (
              <button
                key={field.id}
                type="button"
                onClick={() => onApplyToField(field.id, latestAi)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--content-border)] bg-[var(--card-bg)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Sparkles size={11} />
                应用到{field.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}