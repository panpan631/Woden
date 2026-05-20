import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bot,
  Check,
  ClipboardCopy,
  Download,
  Eraser,
  File as FileIcon,
  FileText,
  FileType,
  MessageSquarePlus,
  Paperclip,
  Presentation,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Trash2,
  UploadCloud,
  User
} from "lucide-react";
import type { AiSettings, ChatMessage, FileReadResult, Workspace } from "../shared/types";
import { buildWorkspacePrompt } from "../shared/ai/buildWorkspacePrompt";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Textarea } from "./components/ui/textarea";
import { WorkspaceContextPanel } from "./components/WorkspaceContextPanel";
import { MarkdownRenderer } from "./components/ai/MarkdownRenderer";

// ── Primitive components ──────────────────────────────────────────────────────

// ── Quick prompts ─────────────────────────────────────────────────────────────

const QUICK_PROMPTS: { label: string; text: string }[] = [
  { label: "总结项目", text: "请总结这个项目的主要内容、技术栈和核心功能。" },
  { label: "下一步计划", text: "根据项目现状，建议下一步的开发计划和优先级。" },
  { label: "生成 README", text: "请帮我生成一份专业的 README.md 文件内容。" },
  { label: "列出待办事项", text: "请列出当前项目可能存在的待办事项和改进点。" }
];

// ── Chat bubble ───────────────────────────────────────────────────────────────

function ChatBubble({
  message,
  onDelete,
  onRetry
}: {
  message: ChatMessage;
  onDelete: () => void;
  onRetry?: () => void;
}) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    void navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className={`group relative flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Copy icon - top right corner on hover */}
      <button
        onClick={handleCopy}
        className="absolute -top-2 right-0 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-400 opacity-0 shadow-sm transition-opacity hover:text-zinc-700 group-hover:opacity-100"
        title="复制消息"
      >
        {copied ? <Check size={12} className="text-green-600" /> : <ClipboardCopy size={12} />}
      </button>

      {/* Avatar */}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          isUser ? "bg-zinc-200 text-zinc-600" : "bg-zinc-950 text-white"
        }`}
      >
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>

      {/* Bubble */}
      <div className="max-w-[76%]">
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? "rounded-tr-sm bg-zinc-950 text-white"
              : "rounded-tl-sm border border-zinc-200 bg-white text-zinc-800"
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          ) : (
            <MarkdownRenderer content={message.content} />
          )}
        </div>

        {/* Actions row (shown on hover) */}
        <div
          className={`mt-1.5 flex items-center gap-3 opacity-0 transition-opacity group-hover:opacity-100 ${
            isUser ? "justify-end" : "justify-start"
          }`}
        >
          {!isUser && onRetry && (
            <Button
              onClick={onRetry}
              variant="ghost"
              size="sm"
              className="h-6 px-1 text-xs text-zinc-400 hover:text-zinc-700"
              title="重新生成"
            >
              <RotateCcw size={11} />
              重试
            </Button>
          )}
          <Button
            onClick={onDelete}
            variant="ghost"
            size="sm"
            className="h-6 px-1 text-xs text-zinc-400 hover:text-red-600"
          >
            <Trash2 size={11} />
            删除
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Quick prompt pills ────────────────────────────────────────────────────────

function QuickPromptBar({
  onSelect,
  disabled,
  compact = false
}: {
  onSelect: (text: string) => void;
  disabled: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "" : "justify-center"}`}>
      {QUICK_PROMPTS.map((p) => (
        <Button
          key={p.label}
          disabled={disabled}
          onClick={() => onSelect(p.text)}
          variant="secondary"
          size={compact ? "sm" : "md"}
          className="rounded-full"
        >
          {p.label}
        </Button>
      ))}
    </div>
  );
}

// ── AiChatPage ────────────────────────────────────────────────────────────────

interface ChatAttachment {
  id: string;
  name: string;
  path: string;
}

const SUPPORTED_CHAT_EXTENSIONS = new Set([
  ".csv",
  ".xlsx",
  ".xls",
  ".xlsm",
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".md",
  ".markdown",
  ".txt"
]);

function basename(p: string) {
  return p.replace(/\\/g, "/").split("/").pop() ?? p;
}

function extensionOf(p: string) {
  const fileName = basename(p);
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

function dataTransferFilePath(file: File): string | null {
  const electronPath = window.workspace.getPathForFile(file);
  return electronPath || (file as File & { path?: string }).path || null;
}

export function AiChatPage({
  workspace,
  onBack,
  onGoToSettings
}: {
  workspace: Workspace;
  onBack: () => void;
  onGoToSettings: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState<string>("");
  const [streamId, setStreamId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [readingAttachments, setReadingAttachments] = useState(false);
  const [exportingChat, setExportingChat] = useState<"markdown" | "txt" | "json" | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<() => void>(() => {});

  // ── Check API key ─────────────────────────────────────────────────────────
  useEffect(() => {
    async function checkKey() {
      try {
        const s = await window.workspace.getAiSettings();
        setSettings(s);
        setApiKeyMissing(!s.apiKey.trim());
      } catch {
        setApiKeyMissing(true);
      }
    }
    void checkKey();
  }, []);

  // ── Load history ──────────────────────────────────────────────────────────
  useEffect(() => {
    async function loadHistory() {
      try {
        const history = await window.workspace.getChatHistory(workspace.id);
        setMessages(history);
      } catch {
        // ignore
      } finally {
        setHistoryLoaded(true);
      }
    }
    void loadHistory();
  }, [workspace.id]);

  // ── Save history ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!historyLoaded) return;
    void window.workspace.saveChatHistory(workspace.id, messages).catch(() => {});
  }, [messages, workspace.id, historyLoaded]);

  // ── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ── Stop streaming ──────────────────────────────────────────────────────
  async function stopStreaming() {
    if (streamId) {
      await window.workspace.ai.stopStream(streamId).catch(() => {});
    }
  }

  // ── Cleanup stream listener on unmount ─────────────────────────────────
  useEffect(() => {
    return () => {
      cleanupRef.current();
    };
  }, []);

  // ── Send message (streaming) ───────────────────────────────────────────
  async function sendMessage(text?: string) {
    const trimmed = (text ?? input).trim();
    if ((!trimmed && attachments.length === 0) || loading) return;

    setError(null);
    const currentInput = trimmed;
    setInput("");

    const currentAttachments = attachments;
    setAttachments([]);

    const attachmentText =
      currentAttachments.length > 0
        ? `\n\n附件：${currentAttachments.map((a) => a.name).join("、")}`
        : "";
    const visibleContent = `${currentInput || "请分析附件内容。"}${attachmentText}`;
    const userMsg: ChatMessage = { role: "user", content: visibleContent };
    const snapshot = messages;
    const next = [...messages, userMsg];
    setMessages(next);
    setLoading(true);
    setStreamingContent("");

    // Clean up any previous stream listener
    cleanupRef.current();
    let cancelled = false;

    try {
      // Always re-fetch settings in case they changed
      const currentSettings = await window.workspace.getAiSettings();
      setSettings(currentSettings);

      if (!currentSettings.apiKey.trim()) {
        setApiKeyMissing(true);
        setMessages(snapshot);
        setLoading(false);
        return;
      }

      setApiKeyMissing(false);
      setReadingAttachments(currentAttachments.length > 0);
      const attachmentResults: FileReadResult[] = [];
      for (const attachment of currentAttachments) {
        attachmentResults.push(await window.workspace.readFileForAi(attachment.path));
      }
      setReadingAttachments(false);

      const attachmentContext =
        attachmentResults.length > 0
          ? `\n\n以下是用户拖入的附件内容，请结合这些内容回答：\n${attachmentResults
              .map(
                (file) =>
                  `\n--- 附件：${file.name}\n路径：${file.path}\n类型：${file.type}\n内容：\n${file.content}`
              )
              .join("\n")}`
          : "";
      const systemContent = buildWorkspacePrompt(workspace);
      const aiMessages = [
        { role: "system" as const, content: systemContent },
        ...messages.map((m) => ({ role: m.role as "user" | "assistant" | "system", content: m.content })),
        { role: "user" as const, content: `${currentInput || "请分析附件内容。"}${attachmentContext}` }
      ];

      // Start streaming
      const { streamId: newStreamId } = await window.workspace.ai.startStream(aiMessages);
      setStreamId(newStreamId);

      // Listen for chunks
      const cleanup = window.workspace.ai.onStreamChunk((chunk) => {
        if (chunk.streamId !== newStreamId || cancelled) return;

        if (chunk.error) {
          setError(chunk.error);
          setLoading(false);
          setStreamId(null);
          if (!streamingContent) {
            setMessages(snapshot);
            setAttachments(currentAttachments);
          } else {
            // Partial result: keep what we have
            setMessages((prev) => [...prev, { role: "assistant", content: streamingContent }]);
          }
          return;
        }

        if (chunk.done) {
          const finalContent = chunk.fullContent ?? "";
          setMessages((prev) => [...prev, { role: "assistant", content: finalContent }]);
          setStreamingContent("");
          setLoading(false);
          setStreamId(null);
        } else {
          setStreamingContent((prev) => prev + (chunk.content ?? ""));
        }
      });
      cleanupRef.current = cleanup;
    } catch (err) {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "发送失败，请重试");
        setMessages(snapshot);
        setAttachments(currentAttachments);
      }
    } finally {
      setReadingAttachments(false);
      if (!streamId) {
        setLoading(false);
      }
    }
  }

  function startNewConversation() {
    if (
      messages.filter((m) => m.role !== "system").length > 0 &&
      !window.confirm("开始新对话将清除当前历史，确认？")
    )
      return;
    setMessages([]);
    setError(null);
  }

  function clearAll() {
    if (!window.confirm("确认清空全部对话历史？")) return;
    setMessages([]);
    setError(null);
  }

  async function exportChat(format: "markdown" | "txt" | "json") {
    setExportingChat(format);
    setError(null);
    try {
      const result = await window.workspace.exportConversation?.(
        workspace.name,
        messages,
        format,
      ) ?? { canceled: true };
      if (!result.canceled) {
        setError(`聊天记录已导出：${result.filePath ?? ""}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "导出聊天记录失败");
    } finally {
      setExportingChat(null);
    }
  }

  // Delete a specific display message (non-system) by its index in displayMessages
  function deleteDisplayMessage(displayIndex: number) {
    const displayMessages = messages.filter((m) => m.role !== "system");
    const target = displayMessages[displayIndex];
    if (!target) return;
    setMessages((prev) => {
      let found = false;
      return prev.filter((m) => {
        if (!found && m === target) {
          found = true;
          return false;
        }
        return true;
      });
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  function addAttachmentPath(filePath: string) {
    const ext = extensionOf(filePath);
    if (!SUPPORTED_CHAT_EXTENSIONS.has(ext)) {
      setError("暂不支持该附件格式。支持 Excel、CSV、PDF、Word、PPT、图片和 Markdown。");
      return;
    }

    setAttachments((prev) => {
      if (prev.some((item) => item.path === filePath)) return prev;
      return [...prev, { id: `${filePath}:${Date.now()}`, name: basename(filePath), path: filePath }];
    });
    setError(null);
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setDragActive(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    Array.from(e.dataTransfer.files).forEach((file) => {
      const filePath = dataTransferFilePath(file);
      if (filePath) addAttachmentPath(filePath);
    });
  }

  const displayMessages = messages.filter((m) => m.role !== "system");
  const modelLabel = settings?.model ?? "deepseek-chat";

  // ── Always render the full shell ──────────────────────────────────────────
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft size={15} />
            返回
          </Button>
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              AI 助手 · {workspace.name}
            </h2>
            <p className="text-xs text-zinc-500">
              {apiKeyMissing
                ? "⚠ 未配置 API Key"
                : `DeepSeek · ${modelLabel} · 工作空间上下文已注入`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {apiKeyMissing && (
            <Button variant="secondary" onClick={onGoToSettings}>
              <Settings size={14} />
              前往设置
            </Button>
          )}
          <Button variant="ghost" onClick={() => void exportChat("markdown")} disabled={messages.length === 0 || exportingChat !== null} title="导出 Markdown">
            {exportingChat === "markdown" ? <RefreshCw size={15} className="animate-spin" /> : <FileText size={15} />}
            导出 Markdown
          </Button>
          <Button variant="ghost" onClick={() => void exportChat("txt")} disabled={messages.length === 0 || exportingChat !== null} title="导出 TXT">
            {exportingChat === "txt" ? <RefreshCw size={15} className="animate-spin" /> : <FileType size={15} />}
            导出 TXT
          </Button>
          <Button variant="ghost" onClick={() => void exportChat("json")} disabled={messages.length === 0 || exportingChat !== null} title="导出 JSON">
            {exportingChat === "json" ? <RefreshCw size={15} className="animate-spin" /> : <Download size={15} />}
            导出 JSON
          </Button>
          <Button variant="ghost" onClick={startNewConversation} title="新建对话">
            <MessageSquarePlus size={15} />
            新建对话
          </Button>
          <Button variant="ghost" onClick={clearAll} title="清空">
            <Eraser size={15} />
            清空
          </Button>
        </div>
      </div>

      {/* Context panel */}
      <WorkspaceContextPanel workspace={workspace} />

      {/* Message area */}
      <div className="min-h-0 flex-1 overflow-auto bg-zinc-50 px-6 py-5">
        {/* API key missing banner (shown in message area, not replacing page) */}
        {apiKeyMissing && displayMessages.length === 0 && !loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-5">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100">
                <Settings size={24} className="text-zinc-400" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-800">尚未配置 API Key</h3>
              <p className="mt-2 max-w-xs text-xs text-zinc-500 leading-relaxed">
                请先在设置中填写 DeepSeek API Key，然后返回此页面开始对话。
              </p>
            </div>
            <Button variant="primary" onClick={onGoToSettings}>
              <Settings size={14} />
              前往设置
            </Button>
          </div>
        ) : displayMessages.length === 0 && !loading ? (
          /* Empty state with quick prompts */
          <div className="flex h-full flex-col items-center justify-center gap-6">
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-950 text-white">
                <Bot size={24} />
              </div>
              <h3 className="text-sm font-semibold text-zinc-800">AI 助手已就绪</h3>
              <p className="mt-1.5 text-xs text-zinc-500">
                {workspace.aiContext ? "已加载项目上下文，输入问题开始对话。" : "输入问题开始对话。"}
              </p>
            </div>
            <QuickPromptBar onSelect={(t) => void sendMessage(t)} disabled={loading} />
          </div>
        ) : (
          <div className="grid gap-5">
            {displayMessages.map((msg, i) => (
              <ChatBubble
                key={i}
                message={msg}
                onDelete={() => deleteDisplayMessage(i)}
                onRetry={
                  msg.role === "assistant" && i > 0 && displayMessages[i - 1].role === "user"
                    ? () => {
                        // Delete this AI reply and the last user message, then re-send
                        const userMsg = displayMessages[i - 1];
                        setMessages((prev) => {
                          const newMsgs = prev.filter((m) => m !== msg && m !== userMsg);
                          return newMsgs;
                        });
                        setInput(userMsg.content);
                      }
                    : undefined
                }
              />
            ))}

            {loading && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-white">
                  <Bot size={14} />
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-zinc-200 bg-white px-4 py-3 max-w-[76%]">
                  {streamingContent ? (
                    <>
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-800">{streamingContent}</p>
                      <span className="mt-1 inline-flex items-center gap-1">
                        <RefreshCw size={11} className="animate-spin text-zinc-400" />
                        <span className="text-xs text-zinc-400">生成中…</span>
                      </span>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-zinc-500">
                      <RefreshCw size={13} className="animate-spin" />
                      {readingAttachments ? "正在读取附件…" : "AI 正在思考…"}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className="border-t border-red-200 bg-red-50 px-6 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Input area */}
      <div
        className={`border-t bg-white px-6 py-4 transition ${
          dragActive ? "border-blue-300 ring-4 ring-inset ring-blue-100" : "border-zinc-200"
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Quick prompts (compact row when messages exist) */}
        {displayMessages.length > 0 && (
          <div className="mb-3">
            <QuickPromptBar
              onSelect={(t) => void sendMessage(t)}
              disabled={loading}
              compact
            />
          </div>
        )}
        {attachments.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {attachments.map((attachment) => (
              <Badge
                key={attachment.id}
                title={attachment.path}
                variant="blue"
                className="max-w-[240px] py-1"
              >
                <FileIcon size={12} className="shrink-0" />
                <span className="truncate">{attachment.name}</span>
                <Button
                  onClick={() => removeAttachment(attachment.id)}
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-blue-500 hover:bg-blue-100 hover:text-blue-800"
                  title="删除附件"
                >
                  ×
                </Button>
              </Badge>
            ))}
          </div>
        )}
        <div className="flex gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {dragActive && (
              <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700">
                <UploadCloud size={14} />
                松开后添加为聊天附件
              </div>
            )}
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入消息，或拖拽文件到这里… (Enter 发送，Shift+Enter 换行)"
            rows={3}
            disabled={loading}
            className="min-h-[72px]"
          />
            <p className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Paperclip size={12} />
              支持 Excel、CSV、PDF、Word、PPT、图片、Markdown
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => void sendMessage()}
            disabled={loading || (!input.trim() && attachments.length === 0)}
            className="self-end"
          >
            {loading ? <RefreshCw size={15} className="animate-spin" /> : <Send size={15} />}
            发送
          </Button>
        </div>
      </div>
    </motion.section>
  );
}
