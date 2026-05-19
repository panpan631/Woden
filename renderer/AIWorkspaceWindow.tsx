/**
 * AIWorkspaceWindow — independent window chat UI for workspace AI
 *
 * Phase 2-D-1: Conversation Persistence
 * - Left conversation sidebar with list, create, rename, delete
 * - Multiple conversations per workspace (workspaceId=0 for global)
 * - Auto-save user and assistant messages
 * - Restore last active conversation on open
 * - Auto-title from first user message (first 40 chars)
 *
 * Phase 2-D-2: Token and Cost Tracking
 * - Usage footer under assistant messages
 * - Conversation aggregate usage summary in header
 *
 * Renders a multi-turn chat interface with streaming output,
 * stop generation, drag-and-drop/file picker attachments,
 * and workspace context injection.
 *
 * This component is loaded via the hash route "#/ai-workspace"
 * inside the independent BrowserWindow created by aiWorkspaceWindow.ts.
 *
 * Uses the preload-exposed APIs via window.workspace.aiWorkspace.*
 * and window.workspace.aiConversation.*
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
  MessageSquare,
  Plus,
  Edit3,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { AIMessage } from "../shared/ai/types";
import type { AIWorkspaceStreamChunk } from "../shared/ai/windowTypes";
import type { AIConversation, AIConversationMessage, ConversationUsageSummary } from "../shared/types";
import { calculateCost, formatTokenCount, formatCost } from "../shared/ai/costCalculator";
import { normalizeModel } from "../shared/ai/modelCatalog";
import { ModelSelector } from "./components/ai/ModelSelector";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { cn } from "./lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Attachment {
  name: string;
  path: string;
  content: string;
}

interface ConversationListItem {
  conversation: AIConversation;
  messages: AIConversationMessage[];
}

// ── Auto-title helper (pure function, no IPC) ────────────────────────────────

export function generateAutoTitle(content: string): string {
  const cleaned = content.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 40) return cleaned;
  return cleaned.slice(0, 40) + "…";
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
  const effectiveWorkspaceId: number | null =
    workspaceId > 0 ? workspaceId : null;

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

  // ── State ────────────────────────────────────────────────────────────────

  // Conversation list
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(true);

  // Sidebar
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Chat
  const [messages, setMessages] = useState<AIConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamId, setStreamId] = useState<string | null>(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [context, setContext] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  // Phase 2-D-2: Conversation usage summary
  const [conversationUsage, setConversationUsage] = useState<ConversationUsageSummary | null>(null);

  // Phase 2-D-3: Model switching
  const [selectedModel, setSelectedModel] = useState("deepseek-chat");

  const chatEndRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // ── Load conversations on mount ────────────────────────────────────────

  const loadConversations = useCallback(async () => {
    try {
      const convList = await window.workspace.aiConversation.list(effectiveWorkspaceId);
      const items: ConversationListItem[] = await Promise.all(
        convList.map(async (conv) => {
          const msgs = await window.workspace.aiConversation.listMessages(conv.id);
          return { conversation: conv, messages: msgs };
        })
      );
      setConversations(items);
      return items;
    } catch (err) {
      console.warn("Failed to load conversations:", err);
      return [];
    }
  }, [effectiveWorkspaceId]);

  // ── Load conversation usage summary ─────────────────────────────────────

  const loadConversationUsage = useCallback(async (convId: string) => {
    try {
      const usage = await window.workspace.aiConversation.getUsageSummary(convId);
      setConversationUsage(usage);
    } catch (err) {
      console.warn("Failed to load conversation usage:", err);
      setConversationUsage(null);
    }
  }, []);

  const restoreLastActive = useCallback(
    async (items: ConversationListItem[]) => {
      if (items.length === 0) return;
      try {
        const lastActive = await window.workspace.aiConversation.getLastActive(
          effectiveWorkspaceId
        );
        if (lastActive) {
          const found = items.find((c) => c.conversation.id === lastActive.id);
          if (found) {
            setActiveConversationId(found.conversation.id);
            setMessages(found.messages);
            void loadConversationUsage(found.conversation.id);
            return;
          }
        }
        setActiveConversationId(items[0].conversation.id);
        setMessages(items[0].messages);
        void loadConversationUsage(items[0].conversation.id);
      } catch (err) {
        console.warn("Failed to restore last active:", err);
        if (items.length > 0) {
          setActiveConversationId(items[0].conversation.id);
          setMessages(items[0].messages);
          void loadConversationUsage(items[0].conversation.id);
        }
      }
    },
    [effectiveWorkspaceId, loadConversationUsage]
  );

  // ── Initial load ──────────────────────────────────────────────────────

  useEffect(() => {
    async function init() {
      setLoadingConversations(true);
      const items = await loadConversations();
      await restoreLastActive(items);
      setLoadingConversations(false);

      if (effectiveWorkspaceId !== null) {
        try {
          const ctx = await window.workspace.buildWorkspaceContext(effectiveWorkspaceId);
          if (ctx && ctx.prompt) {
            setContext(ctx.prompt);
          }
        } catch (err) {
          console.warn("Failed to build workspace context:", err);
        }
      }
      setLoading(false);
    }

    void init();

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
          const activeId = activeConversationIdRef.current;
          if (activeId && finalContent) {
            // Phase 2-D-2: Extract usage from chunk if available, calculate cost
            let usage:
              | {
                  promptTokens: number | null;
                  completionTokens: number | null;
                  totalTokens: number | null;
                  estimatedCostUsd: number | null;
                }
              | undefined;

            if (chunk.usage) {
              const cost = calculateCost(
                {
                  promptTokens: chunk.usage.promptTokens ?? 0,
                  completionTokens: chunk.usage.completionTokens ?? 0,
                  totalTokens: chunk.usage.totalTokens ?? 0,
                },
                undefined
              );
              usage = {
                promptTokens: chunk.usage.promptTokens ?? null,
                completionTokens: chunk.usage.completionTokens ?? null,
                totalTokens: chunk.usage.totalTokens ?? null,
                estimatedCostUsd: cost,
              };
            }

            window.workspace.aiConversation
              .addMessage(activeId, "assistant", finalContent, usage)
              .then((saved) => {
                setMessages((prev) => [...prev, saved]);
                void loadConversations();
                void loadConversationUsage(activeId);
              })
              .catch((err) => console.warn("Failed to save assistant message:", err));
          } else if (finalContent) {
            setMessages((prev) => [
              ...prev,
              {
                id: "",
                conversationId: activeId ?? "",
                role: "assistant" as const,
                content: finalContent,
                createdAt: new Date().toISOString(),
              },
            ]);
          }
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
  }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Ref for active conversation ID (for stream callback) ───────────────

  const activeConversationIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // ── Scroll to bottom when messages change or streaming ─────────────────

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  // ── Focus rename input when renaming starts ───────────────────────────

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  // ── Phase 2-D-3: Sync selectedModel from active conversation ──────────

  useEffect(() => {
    if (!activeConversationId) return;
    const conv = conversations.find(
      (c) => c.conversation.id === activeConversationId
    );
    if (conv) {
      setSelectedModel(normalizeModel(conv.conversation.model));
    }
  }, [activeConversationId, conversations]);

  // ── Phase 2-D-3: Model change handler ────────────────────────────────

  const handleModelChange = useCallback(
    async (model: string) => {
      const normalized = normalizeModel(model);
      setSelectedModel(normalized);
      if (!activeConversationId) return;
      try {
        const updated = await window.workspace.aiConversation.updateModel(
          activeConversationId,
          normalized
        );
        setConversations((prev) =>
          prev.map((item) =>
            item.conversation.id === updated.id
              ? { ...item, conversation: updated }
              : item
          )
        );
      } catch (err) {
        console.warn("Failed to update model:", err);
      }
    },
    [activeConversationId]
  );

  // ── Switch conversation ───────────────────────────────────────────────

  const switchConversation = useCallback(
    async (convId: string) => {
      if (convId === activeConversationId) return;
      if (activeConversationId) {
        await window.workspace.aiConversation.touch(activeConversationId).catch(() => {});
      }
      setActiveConversationId(convId);
      try {
        const msgs = await window.workspace.aiConversation.listMessages(convId);
        setMessages(msgs);
        await window.workspace.aiConversation.touch(convId);
        void loadConversations();
        void loadConversationUsage(convId);
      } catch (err) {
        console.warn("Failed to load messages:", err);
        setMessages([]);
      }
      setStreamingContent("");
      setError(null);
    },
    [activeConversationId, loadConversations, loadConversationUsage]
  );

  // ── Create new conversation ───────────────────────────────────────────

  const handleNewConversation = useCallback(async () => {
    try {
      const conv = await window.workspace.aiConversation.create(
        effectiveWorkspaceId,
        "新对话",
        selectedModel
      );
      if (activeConversationId) {
        await window.workspace.aiConversation.touch(activeConversationId).catch(() => {});
      }
      setConversations((prev) => [
        ...prev,
        { conversation: conv, messages: [] },
      ]);
      setActiveConversationId(conv.id);
      setMessages([]);
      setStreamingContent("");
      setError(null);
      setConversationUsage(null);
    } catch (err) {
      console.warn("Failed to create conversation:", err);
    }
  }, [effectiveWorkspaceId, activeConversationId]);

  // ── Rename conversation ───────────────────────────────────────────────

  const handleStartRename = useCallback(
    (e: React.MouseEvent, convId: string, currentTitle: string) => {
      e.stopPropagation();
      setRenamingId(convId);
      setRenameValue(currentTitle);
    },
    []
  );

  const handleConfirmRename = useCallback(
    async (convId: string) => {
      const newTitle = renameValue.trim();
      if (!newTitle) {
        setRenamingId(null);
        return;
      }
      try {
        const updated = await window.workspace.aiConversation.updateTitle(convId, newTitle);
        setConversations((prev) =>
          prev.map((item) =>
            item.conversation.id === convId
              ? { ...item, conversation: updated }
              : item
          )
        );
      } catch (err) {
        console.warn("Failed to rename conversation:", err);
      }
      setRenamingId(null);
    },
    [renameValue]
  );

  const handleRenameKeyDown = useCallback(
    (e: React.KeyboardEvent, convId: string) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void handleConfirmRename(convId);
      } else if (e.key === "Escape") {
        setRenamingId(null);
      }
    },
    [handleConfirmRename]
  );

  // ── Delete conversation ───────────────────────────────────────────────

  const handleDeleteConfirm = useCallback(
    async (convId: string) => {
      try {
        await window.workspace.aiConversation.delete(convId);
        const remaining = conversations.filter((c) => c.conversation.id !== convId);
        setConversations(remaining);
        if (activeConversationId === convId) {
          if (remaining.length > 0) {
            setActiveConversationId(remaining[0].conversation.id);
            setMessages(remaining[0].messages);
            void loadConversationUsage(remaining[0].conversation.id);
          } else {
            setActiveConversationId(null);
            setMessages([]);
            setConversationUsage(null);
          }
        }
      } catch (err) {
        console.warn("Failed to delete conversation:", err);
      }
      setDeleteConfirmId(null);
    },
    [activeConversationId, conversations, loadConversationUsage]
  );

  // ── Send message / start streaming ─────────────────────────────────────

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text && attachments.length === 0) return;
    if (streaming) return;

    setError(null);

    let convId = activeConversationId;
    if (!convId) {
      try {
        const conv = await window.workspace.aiConversation.create(
          effectiveWorkspaceId,
          "新对话",
          selectedModel
        );
        convId = conv.id;
        setActiveConversationId(conv.id);
        setConversations((prev) => [
          ...prev,
          { conversation: conv, messages: [] },
        ]);
      } catch (err) {
        setError("创建对话失败");
        return;
      }
    }

    let userContent = text;
    if (attachments.length > 0) {
      const attachmentTexts = attachments.map(
        (a) => `[附件: ${a.name}]\n${a.content.slice(0, 2000)}`
      );
      userContent = `${text ? text + "\n\n" : ""}${attachmentTexts.join("\n\n---\n\n")}`;
    }

    try {
      const savedMessage = await window.workspace.aiConversation.addMessage(
        convId,
        "user",
        userContent
      );
      setMessages((prev) => [...prev, savedMessage]);

      const conv = conversations.find((c) => c.conversation.id === convId);
      if (conv && conv.conversation.title === "新对话") {
        const autoTitle = generateAutoTitle(userContent);
        if (autoTitle) {
          await window.workspace.aiConversation.updateTitle(convId, autoTitle);
          setConversations((prev) =>
            prev.map((item) =>
              item.conversation.id === convId
                ? { ...item, conversation: { ...item.conversation, title: autoTitle } }
                : item
            )
          );
        }
      }
    } catch (err) {
      console.warn("Failed to save user message:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: "",
          conversationId: convId!,
          role: "user" as const,
          content: userContent,
          createdAt: new Date().toISOString(),
        },
      ]);
    }

    setInput("");
    setAttachments([]);

    const updatedMessages = messages.map(
      (m): AIMessage => ({ role: m.role, content: m.content })
    );
    updatedMessages.push({ role: "user", content: userContent });

    setStreaming(true);
    setStreamingContent("");

    try {
      const { streamId: sid } = await window.workspace.aiWorkspace.startStream(
        updatedMessages,
        context,
        selectedModel
      );
      setStreamId(sid);
    } catch (err) {
      setStreaming(false);
      setError(err instanceof Error ? err.message : "发送消息失败");
    }
  }, [
    input,
    attachments,
    messages,
    streaming,
    context,
    activeConversationId,
    effectiveWorkspaceId,
    conversations,
  ]);

  // ── Stop generation ─────────────────────────────────────────────────────

  const handleStop = useCallback(async () => {
    if (streamId) {
      await window.workspace.aiWorkspace.stopStream(streamId);
      if (streamingContent) {
        const partialContent = streamingContent + "\n\n[生成已停止]";
        const activeId = activeConversationIdRef.current;
        if (activeId) {
          try {
            const saved = await window.workspace.aiConversation.addMessage(
              activeId,
              "assistant",
              partialContent
            );
            setMessages((prev) => [...prev, saved]);
            void loadConversationUsage(activeId);
          } catch (err) {
            console.warn("Failed to save partial message:", err);
            setMessages((prev) => [
              ...prev,
              {
                id: "",
                conversationId: activeId,
                role: "assistant",
                content: partialContent,
                createdAt: new Date().toISOString(),
              },
            ]);
          }
          void loadConversations();
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: "",
              conversationId: "",
              role: "assistant",
              content: partialContent,
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      }
      setStreaming(false);
      setStreamId(null);
      setStreamingContent("");
    }
  }, [streamId, streamingContent, loadConversations, loadConversationUsage]);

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

  // ── Format time ─────────────────────────────────────────────────────────

  const formatTime = (iso: string): string => {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHour = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return "刚刚";
    if (diffMin < 60) return `${diffMin} 分钟前`;
    if (diffHour < 24) return `${diffHour} 小时前`;
    if (diffDay < 7) return `${diffDay} 天前`;

    return d.toLocaleDateString("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ── Phase 2-D-2: format message usage ───────────────────────────────────

  const renderMessageUsage = (msg: AIConversationMessage) => {
    if (!msg.totalTokens && !msg.estimatedCostUsd) return null;
    const tokens = msg.totalTokens ? formatTokenCount(msg.totalTokens) : null;
    const cost = msg.estimatedCostUsd != null ? formatCost(msg.estimatedCostUsd) : null;
    if (!tokens && !cost) return null;
    const parts: string[] = [];
    if (tokens) parts.push(`${tokens} tokens`);
    if (cost) parts.push(cost);
    return (
      <p className="text-[10px] text-zinc-400 mt-1">
        {parts.join(" · ")}
      </p>
    );
  };

  // ── Loading state ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50">
        <div className="flex items-center gap-2 text-sm text-zinc-500">
          <Bot size={18} className="animate-pulse" />
          正在加载…
        </div>
      </div>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div
      className={cn(
        "flex h-screen bg-zinc-50",
        dragOver && "ring-2 ring-blue-400 ring-inset"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* ── Conversation Sidebar ── */}
      <aside
        className={cn(
          "flex flex-col border-r border-zinc-200 bg-white transition-all duration-200 shrink-0",
          sidebarOpen ? "w-64" : "w-0 overflow-hidden"
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-3">
          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            对话
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSidebarOpen(false)}
            className="h-6 w-6 p-0 text-zinc-400 hover:text-zinc-700"
            title="收起侧栏"
          >
            <ChevronLeft size={14} />
          </Button>
        </div>

        {/* New Conversation Button */}
        <div className="px-2 py-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleNewConversation}
            className="w-full justify-start gap-1.5 text-xs"
          >
            <Plus size={13} />
            新建对话
          </Button>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
          {loadingConversations && conversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <p className="text-xs text-zinc-400">加载中…</p>
            </div>
          ) : conversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <MessageSquare size={20} className="mx-auto mb-2 text-zinc-300" />
              <p className="text-xs text-zinc-400">暂无对话</p>
              <p className="text-[11px] text-zinc-300 mt-1">
                点击上方按钮创建
              </p>
            </div>
          ) : (
            conversations.map((item) => {
              const conv = item.conversation;
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={cn(
                    "group relative flex items-center gap-1 rounded-lg px-2.5 py-2 cursor-pointer transition-colors",
                    isActive
                      ? "bg-blue-50 text-blue-700"
                      : "hover:bg-zinc-100 text-zinc-700"
                  )}
                  onClick={() => void switchConversation(conv.id)}
                >
                  {/* Icon */}
                  <MessageSquare
                    size={13}
                    className="shrink-0 opacity-60"
                  />

                  {/* Title & Time */}
                  <div className="flex-1 min-w-0">
                    {renamingId === conv.id ? (
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => handleRenameKeyDown(e, conv.id)}
                        onBlur={() => void handleConfirmRename(conv.id)}
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                          "w-full text-xs bg-white border border-zinc-300 rounded px-1 py-0.5",
                          "focus:outline-none focus:border-blue-400"
                        )}
                      />
                    ) : (
                      <>
                        <p className="text-xs font-medium truncate leading-tight">
                          {conv.title}
                        </p>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          {formatTime(conv.updatedAt)}
                          {conv.workspaceId === null && (
                            <span className="ml-1 text-zinc-300">· 全局</span>
                          )}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  <div
                    className={cn(
                      "flex items-center gap-0.5",
                      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    )}
                  >
                    {deleteConfirmId === conv.id ? (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteConfirm(conv.id);
                          }}
                          className="h-5 w-5 flex items-center justify-center rounded text-red-500 hover:bg-red-50"
                          title="确认删除"
                        >
                          <Check size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmId(null);
                          }}
                          className="h-5 w-5 flex items-center justify-center rounded text-zinc-400 hover:bg-zinc-100"
                          title="取消"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => handleStartRename(e, conv.id, conv.title)}
                          className="h-5 w-5 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100"
                          title="重命名"
                        >
                          <Edit3 size={10} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmId(conv.id);
                          }}
                          className="h-5 w-5 flex items-center justify-center rounded text-zinc-400 hover:text-red-500 hover:bg-red-50"
                          title="删除"
                        >
                          <Trash2 size={10} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Sidebar toggle button (when closed) */}
      {!sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-10 w-5 flex items-center justify-center bg-white border border-zinc-200 rounded-r-md shadow-sm text-zinc-400 hover:text-zinc-700"
          title="打开侧栏"
        >
          <ChevronRight size={13} />
        </button>
      )}

      {/* ── Main Chat Area ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* ── Header ── */}
        <header className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            {!sidebarOpen && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                className="h-7 w-7 p-0 text-zinc-400 hover:text-zinc-700 mr-1"
                title="打开侧栏"
              >
                <ChevronRight size={14} />
              </Button>
            )}
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Bot size={15} />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-zinc-900 leading-tight">
                AI 工作台
              </h1>
              <p className="text-xs text-zinc-400">
                {effectiveWorkspaceId !== null
                  ? `当前工作空间：${label}`
                  : "当前工作空间：无（全局对话）"}
              </p>
              {/* ── Phase 2-D-2: Conversation usage summary ── */}
              {conversationUsage && conversationUsage.totalTokens > 0 && (
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  累计 {formatTokenCount(conversationUsage.totalTokens)} tokens · {formatCost(conversationUsage.totalCostUsd)}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* ── Phase 2-D-3: Model Selector ── */}
            <ModelSelector
              value={selectedModel}
              disabled={streaming}
              onChange={handleModelChange}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="text-zinc-400 hover:text-zinc-700"
              title="清空对话（仅清空显示，不影响已保存的消息）"
            >
              <Trash2 size={14} />
            </Button>
          </div>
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
                  {effectiveWorkspaceId !== null
                    ? "工作空间上下文已加载。输入问题开始对话，或拖放文件以附加。"
                    : "输入问题开始全局对话，或从工作空间卡片打开以使用工作空间上下文。"}
                </p>
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <motion.div
              key={msg.id || i}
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
                  <Bot size={14} />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words",
                  msg.role === "user"
                    ? "bg-blue-500 text-white"
                    : "bg-white border border-zinc-200 text-zinc-800"
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-medium opacity-60">
                    {msg.role === "user" ? "你" : "AI"}
                  </span>
                  <span className="text-[9px] opacity-40">{formatTime(msg.createdAt)}</span>
                </div>
                {msg.content}
                {/* ── Phase 2-D-2: Message usage footer ── */}
                {msg.role === "assistant" && renderMessageUsage(msg)}
              </div>
              {msg.role === "user" && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white">
                  <User size={14} />
                </div>
              )}
            </motion.div>
          ))}

          {/* ── Streaming content ── */}
          {streamingContent && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              className="flex gap-3 justify-start"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <Bot size={14} />
              </div>
              <div className="max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words bg-white border border-zinc-200 text-zinc-800">
                {streamingContent}
                <span className="inline-block w-1.5 h-4 ml-0.5 bg-blue-500 animate-pulse rounded-sm" />
              </div>
            </motion.div>
          )}

          {/* ── Error display ── */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* ── Attachments bar ── */}
        {attachments.length > 0 && (
          <div className="shrink-0 border-t border-zinc-200 bg-white px-4 py-2">
            <div className="flex flex-wrap gap-2">
              {attachments.map((att, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs text-zinc-600"
                >
                  <FileIcon size={12} />
                  <span className="max-w-[120px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(i)}
                    className="ml-0.5 text-zinc-400 hover:text-red-500"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Input area ── */}
        <div className="shrink-0 border-t border-zinc-200 bg-white px-4 py-3">
          <div className="flex items-end gap-2">
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入消息…"
                disabled={streaming}
                rows={2}
                className={cn(
                  "w-full resize-none rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm",
                  "focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent",
                  "placeholder:text-zinc-400",
                  streaming && "opacity-50 cursor-not-allowed"
                )}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePickFiles}
                disabled={streaming}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors",
                  streaming && "opacity-50 cursor-not-allowed"
                )}
                title="附加文件"
              >
                <Paperclip size={16} />
              </button>

              {streaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
                  title="停止生成"
                >
                  <Square size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!input.trim() && attachments.length === 0}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors",
                    (!input.trim() && attachments.length === 0) && "opacity-50 cursor-not-allowed"
                  )}
                  title="发送"
                >
                  <Send size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
