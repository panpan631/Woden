/**
 * AIWorkspaceWindow — independent window chat UI for workspace AI
 *
 * Renders a multi-turn chat interface with streaming output,
 * stop generation, drag-and-drop/file picker attachments,
 * and workspace context injection.
 *
 * This component is loaded via the hash route "#/ai-workspace"
 * inside the independent BrowserWindow created by aiWorkspaceWindow.ts.
 *
 * Uses the preload-exposed AI workspace API via window.workspace.ai.*
 * and window.workspace.buildWorkspaceContext().
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  Paperclip,
  Send,
  Square,
  Trash2,
  User,
  X,
  File as FileIcon,
} from "lucide-react";
import type { AIMessage } from "../shared/ai/types";
import type { AIWorkspaceStreamChunk } from "../shared/ai/windowTypes";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { cn } from "./lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Attachment {
  name: string;
  path: string;
  content: string;
}

// ── URL parameter parsing ────────────────────────────────────────────────────

function getUrlParams(): { workspaceId: number; label: string } {
  const hash = window.location.hash;
  const searchParams = new URLSearchParams(hash.split("?")[1] ?? "");
  return {
    workspaceId: parseInt(searchParams.get("workspaceId") ?? "0", 10),
    label: searchParams.get("label") ?? "AI 助手",
  };
}

// ── Component ─────────────────────────────────────────────────────────────────

export function AIWorkspaceWindow() {
  const { workspaceId, label } = getUrlParams();

  // ── Defensive guard: check that the AI workspace API exists ──────────
  if (
    !window.workspace ||
    !window.workspace.aiWorkspace ||
    typeof window.workspace.aiWorkspace.startStream !== "function"
  ) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50">
        <div className="max-w-sm text-center px-6">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
            <Bot size={24} className="text-red-400" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-800">AI 工作空间 API 未就绪</h3>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            预加载脚本可能未正确加载。请检查 preload 路径配置并重启应用。
          </p>
        </div>
      </div>
    );
  }
  // ── End defensive guard ──────────────────────────────────────────────

  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamId, setStreamId] = useState<string | null>(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [context, setContext] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  // ── Load workspace context on mount ──────────────────────────────────────

  useEffect(() => {
    async function init() {
      try {
        // Build workspace context via existing API
        const ctx = await window.workspace.buildWorkspaceContext(workspaceId);
        if (ctx && ctx.prompt) {
          setContext(ctx.prompt);
        }
      } catch (err) {
        console.warn("Failed to build workspace context:", err);
      } finally {
        setLoading(false);
      }
    }

    if (workspaceId > 0) {
      void init();
    } else {
      setLoading(false);
    }

    // Listen for stream chunks from main process via the AI workspace API
    const unsub = window.workspace.aiWorkspace.onStreamChunk(
      (chunk: AIWorkspaceStreamChunk) => {
        if (chunk.error) {
          setError(chunk.error);
          setStreaming(false);
          setStreamId(null);
          return;
        }

        if (chunk.content) {
          setStreamingContent((prev) => prev + (chunk.content ?? ""));
        }

        if (chunk.done) {
          const finalContent = chunk.fullContent ?? streamingContent;
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: finalContent },
          ]);
          setStreaming(false);
          setStreamId(null);
          setStreamingContent("");
        }
      }
    );

    if (unsub) {
      cleanupRef.current = unsub;
    }

    return () => {
      cleanupRef.current?.();
    };
  }, [workspaceId]);

  // ── Scroll to bottom when messages change or streaming ───────────────────

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  // ── Send message / start streaming ───────────────────────────────────────

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text && attachments.length === 0) return;
    if (streaming) return;

    setError(null);

    // Build the user message with optional attachment context
    let userContent = text;
    if (attachments.length > 0) {
      const attachmentTexts = attachments.map(
        (a) => `[附件: ${a.name}]\n${a.content.slice(0, 2000)}`
      );
      userContent = `${text ? text + "\n\n" : ""}${attachmentTexts.join("\n\n---\n\n")}`;
    }

    const userMessage: AIMessage = { role: "user", content: userContent };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput("");
    setAttachments([]);

    // Try streaming first
    setStreaming(true);
    setStreamingContent("");

    try {
      const { streamId: sid } = await window.workspace.aiWorkspace.startStream(
        updatedMessages,
        context
      );
      setStreamId(sid);
    } catch (err) {
      // Fallback: non-streaming
      setStreaming(false);
      setError(
        err instanceof Error ? err.message : "发送消息失败"
      );
    }
  }, [input, attachments, messages, streaming, context]);

  // ── Stop generation ─────────────────────────────────────────────────────

  const handleStop = useCallback(async () => {
    if (streamId) {
      await window.workspace.aiWorkspace.stopStream(streamId);
      if (streamingContent) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: streamingContent + "\n\n[生成已停止]" },
        ]);
      }
      setStreaming(false);
      setStreamId(null);
      setStreamingContent("");
    }
  }, [streamId, streamingContent]);

  // ── File picker ─────────────────────────────────────────────────────────

  const handlePickFiles = useCallback(async () => {
    try {
      const filePaths = await window.workspace.aiWorkspace.pickFiles();
      for (const fp of filePaths) {
        const result = await window.workspace.aiWorkspace.parseAttachment(fp);
        if (result.type !== "unsupported" || result.content) {
          setAttachments((prev) => [
            ...prev,
            { name: result.name, path: result.path, content: result.content },
          ]);
        }
      }
    } catch (err) {
      console.warn("File pick failed:", err);
    }
  }, []);

  // ── Drag and drop ───────────────────────────────────────────────────────

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      const path = window.workspace.getPathForFile(file);
      if (path) {
        const result = await window.workspace.aiWorkspace.parseAttachment(path);
        if (result.type !== "unsupported" || result.content) {
          setAttachments((prev) => [
            ...prev,
            { name: result.name, path: result.path, content: result.content },
          ]);
        }
      } else {
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            path: "",
            content: `[拖放文件: ${file.name}, ${(file.size / 1024).toFixed(1)} KB]`,
          },
        ]);
      }
    }
  }, []);

  // ── Remove attachment ───────────────────────────────────────────────────

  const removeAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // ── Clear chat ──────────────────────────────────────────────────────────

  const handleClear = useCallback(() => {
    setMessages([]);
    setStreamingContent("");
    setError(null);
  }, []);

  // ── Key handler ─────────────────────────────────────────────────────────

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void handleSend();
      }
    },
    [handleSend]
  );

  // ── Loading state ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50">
        <div className="flex items-center gap-2 text-sm text-zinc-500">
          <Bot size={18} className="animate-pulse" />
          正在加载工作空间上下文…
        </div>
      </div>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div
      className={cn(
        "flex h-screen flex-col bg-zinc-50",
        dragOver && "ring-2 ring-blue-400 ring-inset"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* ── Header ── */}
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Bot size={15} />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-900 leading-tight">
              AI 工作台
            </h1>
            <p className="text-xs text-zinc-400">
              {workspaceId > 0 ? `当前工作空间：${label}` : "当前工作空间：无"}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClear}
          className="text-zinc-400 hover:text-zinc-700"
          title="清空对话"
        >
          <Trash2 size={14} />
        </Button>
      </header>

      {/* ── Drag overlay hint ── */}
      {dragOver && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-blue-50/80 backdrop-blur-[2px] pointer-events-none">
          <div className="rounded-2xl bg-white px-6 py-4 shadow-lg ring-1 ring-blue-200">
            <p className="text-sm font-medium text-blue-700">释放以添加文件</p>
          </div>
        </div>
      )}

      {/* ── Messages area ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && !streamingContent && (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-xs text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100">
                <Bot size={22} className="text-zinc-400" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-800">
                {label} — AI 助手
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
                工作空间上下文已加载。输入问题开始对话，或拖放文件以附加。
              </p>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "flex gap-3",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {msg.role === "assistant" && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <Bot size={13} />
              </div>
            )}
            <div
              className={cn(
                "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                msg.role === "user"
                  ? "bg-zinc-900 text-white"
                  : "bg-white text-zinc-800 border border-zinc-200"
              )}
            >
              {msg.content}
            </div>
            {msg.role === "user" && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-600">
                <User size={13} />
              </div>
            )}
          </motion.div>
        ))}

        {/* Streaming indicator */}
        {streamingContent && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-3"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <Bot size={13} />
            </div>
            <div className="max-w-[80%] rounded-2xl bg-white px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap border border-zinc-200">
              {streamingContent}
              <span className="inline-block w-1.5 h-4 ml-0.5 bg-zinc-400 animate-pulse" />
            </div>
          </motion.div>
        )}

        {/* Error message */}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* ── Attachments strip ── */}
      {attachments.length > 0 && (
        <div className="shrink-0 border-t border-zinc-200 bg-white px-4 py-2">
          <div className="flex flex-wrap gap-2">
            {attachments.map((att, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs text-zinc-700"
              >
                <FileIcon size={11} />
                <span className="max-w-[160px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(i)}
                  className="ml-0.5 text-zinc-400 hover:text-zinc-700"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Input area ── */}
      <div className="shrink-0 border-t border-zinc-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handlePickFiles}
            disabled={streaming}
            className="shrink-0 text-zinc-400 hover:text-zinc-700"
            title="附加文件"
          >
            <Paperclip size={16} />
          </Button>

          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              streaming
                ? "AI 正在生成…"
                : attachments.length > 0
                  ? "输入消息，或发送附件…"
                  : "输入消息…"
            }
            disabled={streaming}
            className="flex-1 h-9 text-sm rounded-xl"
          />

          {streaming ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleStop}
              className="shrink-0 text-red-600 border-red-200 hover:bg-red-50"
              title="停止生成"
            >
              <Square size={14} className="fill-current" />
              停止
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={handleSend}
              disabled={!input.trim() && attachments.length === 0}
              className="shrink-0"
            >
              <Send size={14} />
              发送
            </Button>
          )}
        </div>
        {messages.length > 0 && (
          <p className="mt-1.5 text-[11px] text-zinc-400 text-center">
            {streaming
              ? "AI 正在生成回答…"
              : `${messages.filter((m) => m.role === "user").length} 条用户消息`}
          </p>
        )}
      </div>
    </div>
  );
}
