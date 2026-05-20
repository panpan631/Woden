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
 * Phase 2-D-4: Conversation Export
 * - Export button in header with format selection menu
 * - Supports Markdown, Plain Text, and JSON export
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

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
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
  Download,
} from "lucide-react";
import type { AIMessage } from "../shared/ai/types";
import type { AIWorkspaceStreamChunk } from "../shared/ai/windowTypes";
import type { AIConversation, AIConversationMessage, ConversationUsageSummary } from "../shared/types";
import { calculateCost, formatTokenCount, formatCost } from "../shared/ai/costCalculator";
import { normalizeModel } from "../shared/ai/modelCatalog";
import { ModelSelector } from "./components/ai/ModelSelector";
import { Button } from "./components/ui/button";
import { getAvailableModels } from "../shared/ai/modelCatalog";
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

type ExportFormat = "md" | "txt" | "json";

// ── Auto-title helper (pure function, no IPC) ────────────────────────────────

export function generateAutoTitle(content: string): string {
  const cleaned = content.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 40) return cleaned;
  return cleaned.slice(0, 40) + "\u2026";
}

// ── URL parameter parsing ────────────────────────────────────────────────────

function getUrlParams(): { workspaceId: number; label: string } {
  const hash = window.location.hash;
  const searchParams = new URLSearchParams(hash.split("?")[1] ?? "");
  return {
    workspaceId: parseInt(searchParams.get("workspaceId") ?? "0", 10),
    label: searchParams.get("label") ?? "AI \u52a9\u624b",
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
      <div className="flex h-screen items-center justify-center bg-[var(--content-bg)]">
        <div className="max-w-sm text-center px-6">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
            <Bot size={24} className="text-red-400" />
          </div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">AI \u5de5\u4f5c\u7a7a\u95f4 API \u672a\u5c31\u7eea</h3>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            \u9884\u52a0\u8f7d\u811a\u672c\u53ef\u80fd\u672a\u6b63\u786e\u52a0\u8f7d\u3002\u8bf7\u68c0\u67e5 preload \u8def\u5f84\u914d\u7f6e\u5e76\u91cd\u542f\u5e94\u7528\u3002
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
  const [customModel, setCustomModel] = useState<string | undefined>(undefined);
  const configuredModels = useMemo(
    () => getAvailableModels(customModel),
    [customModel]
  );

  // Phase 2-D-4: Export
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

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

      // Load AI settings to get the custom model name
      try {
        const settings = await window.workspace.getAiSettings();
        setCustomModel(settings.model);
        const models = getAvailableModels(settings.model);
        if (models.length > 0) {
          setSelectedModel(models[0].model);
        }
      } catch (err) {
        console.warn("Failed to load AI settings:", err);
      }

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
      const normalized = normalizeModel(conv.conversation.model);
      const configured = configuredModels.find((item) => item.model === normalized);
      setSelectedModel(configured?.model ?? configuredModels[0]?.model ?? normalized);
    }
  }, [activeConversationId, conversations, configuredModels]);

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
      setExportSuccess(null);
    },
    [activeConversationId, loadConversations, loadConversationUsage]
  );

  // ── Create new conversation ───────────────────────────────────────────

  const handleNewConversation = useCallback(async () => {
    try {
      const conv = await window.workspace.aiConversation.create(
        effectiveWorkspaceId,
        "\u65b0\u5bf9\u8bdd",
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
      setExportSuccess(null);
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

  // ── Phase 2-D-4: Export conversation ──────────────────────────────────

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (!activeConversationId) return;
      setExportMenuOpen(false);
      setExportSuccess(null);
      setExporting(true);

      try {
        const result = await window.workspace.aiConversation.export(
          activeConversationId,
          format
        );

        if (result.success && result.filePath) {
          setExportSuccess(`\u5bf9\u8bdd\u5df2\u5bfc\u51fa\u5230: ${result.filePath}`);
          setTimeout(() => setExportSuccess(null), 8000);
        } else {
          setError(result.error ?? "\u5bfc\u51fa\u5931\u8d25");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "\u5bfc\u51fa\u5bf9\u8bdd\u65f6\u53d1\u751f\u9519\u8bef");
      } finally {
        setExporting(false);
      }
    },
    [activeConversationId]
  );

  // ── Close export menu on outside click ────────────────────────────────

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    }
    if (exportMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [exportMenuOpen]);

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
          "\u65b0\u5bf9\u8bdd",
          selectedModel
        );
        convId = conv.id;
        setActiveConversationId(conv.id);
        setConversations((prev) => [
          ...prev,
          { conversation: conv, messages: [] },
        ]);
      } catch (err) {
        setError("\u521b\u5efa\u5bf9\u8bdd\u5931\u8d25");
        return;
      }
    }

    let userContent = text;
    if (attachments.length > 0) {
      const attachmentTexts = attachments.map(
        (a) => `[\u9644\u4ef6: ${a.name}]\n${a.content.slice(0, 2000)}`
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
      if (conv && conv.conversation.title === "\u65b0\u5bf9\u8bdd") {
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
      setError(err instanceof Error ? err.message : "\u53d1\u9001\u6d88\u606f\u5931\u8d25");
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
        const partialContent = streamingContent + "\n\n[\u751f\u6210\u5df2\u505c\u6b62]";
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
            content: `[\u62d6\u653e\u6587\u4ef6: ${file.name}, ${(file.size / 1024).toFixed(1)} KB]`,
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

    if (diffMin < 1) return "\u521a\u521a";
    if (diffMin < 60) return `${diffMin} \u5206\u949f\u524d`;
    if (diffHour < 24) return `${diffHour} \u5c0f\u65f6\u524d`;
    if (diffDay < 7) return `${diffDay} \u5929\u524d`;

    return d.toLocaleDateString("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ── Phase 2-D-2: format message usage ───────────────────────────────────

  const renderMessageUsage = (msg: AIConversationMessage) => {
    if ((!msg.totalTokens || msg.totalTokens === 0) && (!msg.estimatedCostUsd || msg.estimatedCostUsd === 0)) return null;
    const tokens = msg.totalTokens && msg.totalTokens > 0 ? formatTokenCount(msg.totalTokens) : null;
    const cost = msg.estimatedCostUsd != null && msg.estimatedCostUsd > 0 ? formatCost(msg.estimatedCostUsd) : null;
    if (!tokens && !cost) return null;
    const parts: string[] = [];
    if (tokens) parts.push(`${tokens} tokens`);
    if (cost) parts.push(cost);
    return (
      <p className="text-[10px] text-[var(--text-secondary)] mt-1">
        {parts.join(" \u00b7 ")}
      </p>
    );
  };

  // ── Loading state ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--content-bg)]">
        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Bot size={18} className="animate-pulse" />
          {"\u6b63\u5728\u52a0\u8f7d\u2026"}
        </div>
      </div>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div
      className={cn(
        "flex h-screen bg-[var(--content-bg)]",
        dragOver && "ring-2 ring-[var(--accent)] ring-inset"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* ── Conversation Sidebar ── */}
      <aside
        className={cn(
          "flex flex-col border-r border-[var(--content-border)] bg-white transition-all duration-200 shrink-0",
          sidebarOpen ? "w-64" : "w-0 overflow-hidden"
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-[var(--content-border)] px-3 py-3">
          <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            {"\u5bf9\u8bdd"}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSidebarOpen(false)}
            className="h-6 w-6 p-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="收起侧栏"
          >
            <ChevronLeft size={14} />
          </Button>
        </div>

        {/* New Conversation Button */}
        <div className="px-2 py-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleNewConversation}
            className="w-full justify-start gap-1.5 text-xs"
          >
            <Plus size={13} />
            {"\u65b0\u5efa\u5bf9\u8bdd"}
          </Button>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
          {loadingConversations && conversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <p className="text-xs text-[var(--text-secondary)]">{"\u52a0\u8f7d\u4e2d\u2026"}</p>
            </div>
          ) : conversations.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <MessageSquare size={20} className="mx-auto mb-2 text-[var(--text-secondary)] opacity-60" />
              <p className="text-xs text-[var(--text-secondary)]">{"\u6682\u65e0\u5bf9\u8bdd"}</p>
              <p className="text-[11px] text-[var(--text-secondary)] opacity-70 mt-1">
                {"\u70b9\u51fb\u4e0a\u65b9\u6309\u94ae\u521b\u5efa"}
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
                      ? "bg-[var(--sidebar-active)] text-[var(--text-primary)]"
                      : "hover:bg-[var(--sidebar-hover)] text-[var(--sidebar-text)]"
                  )}
                  onClick={() => void switchConversation(conv.id)}
                >
                  <MessageSquare size={13} className="shrink-0 opacity-60" />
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
                          "w-full text-xs bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-1 py-0.5",
                          "focus:outline-none focus:border-[var(--accent)]"
                        )}
                      />
                    ) : (
                      <>
                        <p className="text-xs font-medium truncate leading-tight">
                          {conv.title}
                        </p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                          {formatTime(conv.updatedAt)}
                          {conv.workspaceId === null && (
                            <span className="ml-1 text-[var(--text-secondary)] opacity-70">\u00b7 \u5168\u5c40</span>
                          )}
                        </p>
                      </>
                    )}
                  </div>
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
                          className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)]"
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
                          className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)] opacity-0 group-hover:opacity-100"
                          title="重命名"
                        >
                          <Edit3 size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmId(conv.id);
                          }}
                          className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-red-50 hover:text-red-500 opacity-0 group-hover:opacity-100"
                          title="删除"
                        >
                          <Trash2 size={11} />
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

      {/* ── Main Chat Area ── */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Chat Header */}
        <header className="flex items-center justify-between border-b border-[var(--content-border)] bg-white px-4 py-3 shrink-0">
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                className="h-6 w-6 p-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                title="展开侧栏"
              >
                <ChevronRight size={14} />
              </Button>
            )}
            <div className="flex items-center gap-2">
              <Bot size={18} className="text-[var(--text-secondary)]" />
              <h1 className="text-sm font-semibold text-[var(--text-primary)]">
                {activeConversationId
                  ? conversations.find((c) => c.conversation.id === activeConversationId)?.conversation.title ?? label
                  : label}
              </h1>
            </div>
            {activeConversationId && conversationUsage && (conversationUsage.totalTokens !== null && conversationUsage.totalTokens > 0) && (
              <div className="hidden sm:flex items-center gap-2 ml-2 text-[10px] text-[var(--text-secondary)] border-l border-[var(--content-border)] pl-3">
                <span>
                  {formatTokenCount(conversationUsage.totalTokens) + " tokens"}
                </span>
                {conversationUsage.totalCostUsd !== null && conversationUsage.totalCostUsd > 0 && (
                  <span>{formatCost(conversationUsage.totalCostUsd)}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Phase 2-D-3: Model Selector */}
            {activeConversationId && (
              <ModelSelector value={selectedModel} onChange={handleModelChange} models={configuredModels} />
            )}

            {/* Phase 2-D-4: Export Button */}
            {activeConversationId && messages.length > 0 && (
              <div className="relative" ref={exportMenuRef}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  disabled={exporting}
                  className="h-7 text-xs gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  title="导出对话"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">导出</span>
                </Button>
                {exportMenuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-[var(--content-border)] rounded-lg shadow-lg z-50 py-1">
                    <button
                      type="button"
                      onClick={() => void handleExport("md")}
                      className="w-full text-left px-3 py-1.5 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                    >
                      Markdown (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport("txt")}
                      className="w-full text-left px-3 py-1.5 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                    >
                      纯文本 (.txt)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport("json")}
                      className="w-full text-left px-3 py-1.5 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                    >
                      JSON (.json)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Export Success Banner */}
        {exportSuccess && (
          <div className="bg-green-50 border-b border-green-200 px-4 py-2">
            <p className="text-xs text-green-700 flex items-center gap-1">
              <Check size={12} className="text-green-500" />
              {exportSuccess}
            </p>
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.length === 0 && !streaming ? (
            <div className="flex h-full items-center justify-center">
              <div className="text-center max-w-sm">
                <Bot size={40} className="mx-auto mb-4 text-[var(--text-secondary)] opacity-60" />
                <h2 className="text-base font-medium text-[var(--text-primary)] mb-1">
                  {activeConversationId ? "开始对话" : "创建工作区AI对话"}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {activeConversationId
                    ? "在下方输入消息，与AI助手讨论工作区相关的问题。"
                    : "点击左侧「新建对话」按钮开始。支持文件拖拽、粘贴附件等。\n\n工作区AI会基于您的工作区上下文进行智能分析。"}
                </p>
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div
                  key={msg.id || Math.random().toString()}
                  className={cn(
                    "flex gap-3",
                    msg.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  {msg.role === "assistant" && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-active)]">
                      <Bot size={14} className="text-[var(--text-secondary)]" />
                    </div>
                  )}
                  <div
                    className={cn(
                      "max-w-[75%] rounded-2xl px-4 py-2.5",
                      msg.role === "user"
                        ? "bg-[var(--sidebar-active)] text-[var(--text-primary)] rounded-br-md"
                        : "bg-white border border-[var(--content-border)] text-[var(--text-primary)] rounded-bl-md"
                    )}
                  >
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                    {msg.role === "assistant" && renderMessageUsage(msg)}
                    <p
                      className={cn(
                        "text-[10px] mt-1",
                        msg.role === "user" ? "text-[var(--text-secondary)]" : "text-[var(--text-secondary)]"
                      )}
                    >
                      {formatTime(msg.createdAt)}
                    </p>
                  </div>
                  {msg.role === "user" && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-active)]">
                      <User size={14} className="text-[var(--text-secondary)]" />
                    </div>
                  )}
                </div>
              ))}

              {/* Streaming message */}
              {streaming && streamingContent && (
                <div className="flex gap-3 justify-start">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-active)]">
                    <Bot size={14} className="text-[var(--text-secondary)]" />
                  </div>
                  <div className="max-w-[75%] rounded-2xl px-4 py-2.5 bg-white border border-[var(--content-border)] text-[var(--text-primary)] rounded-bl-md">
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">
                      {streamingContent}
                      <span className="inline-block w-1.5 h-4 bg-[var(--accent)] animate-pulse ml-0.5" />
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mx-4 mb-2">
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2">
              <span className="text-xs text-red-600 flex-1">{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-red-400 hover:text-red-600"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Attachments */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pb-2">
            {attachments.map((att, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2.5 py-1.5 text-xs text-[var(--sidebar-text)]"
              >
                <FileIcon size={12} />
                <span className="max-w-[120px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(idx)}
                  className="text-[var(--text-secondary)] hover:text-red-500 ml-0.5"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input Area */}
        <div className="border-t border-[var(--content-border)] bg-white px-4 py-3">
          <div className="flex items-end gap-2 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-orange-100 transition-colors">
            <button
              type="button"
              onClick={handlePickFiles}
              className="shrink-0 rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors"
              title="添加附件"
            >
              <Paperclip size={16} />
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
              rows={1}
              className="flex-1 resize-none text-sm bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[#9ca3af] min-h-[24px] max-h-[120px]"
              style={{ fieldSizing: "content" }}
            />
            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="shrink-0 rounded-lg bg-red-500 p-1.5 text-white hover:bg-red-600 transition-colors"
                title="停止生成"
              >
                <Square size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!input.trim() && attachments.length === 0}
                className="shrink-0 rounded-lg bg-[var(--button-primary-bg)] p-1.5 text-[var(--button-primary-text)] hover:bg-[#1f2937] disabled:bg-[#d1d5db] disabled:cursor-not-allowed transition-colors"
                title="发送"
              >
                <Send size={16} />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[10px] text-[var(--text-secondary)] text-center">
            AI 回复仅供参考，请验证重要信息
          </p>
        </div>
      </div>
    </div>
  );
}
