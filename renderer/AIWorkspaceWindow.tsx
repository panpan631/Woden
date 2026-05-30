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
import { Archive, X } from "lucide-react";
import type { AIMessage } from "../shared/ai/types";
import type { AIWorkspaceStreamChunk } from "../shared/ai/windowTypes";
import type { AIConversation, AIConversationMessage, ConversationUsageSummary, VaultItem } from "../shared/types";
import { VaultRefInfo, VaultSaveStatus } from "./components/ai/workspace/AIWorkspaceMessageList";
import { calculateCost } from "../shared/ai/costCalculator";
import { normalizeModel, getAvailableModels } from "../shared/ai/modelCatalog";
import { cn } from "./lib/utils";
import type { Attachment, ConversationListItem } from "./components/ai/workspace/types";
import { generateAutoTitle, getUrlParams } from "./components/ai/workspace/utils";
import { AIWorkspaceUnavailableState } from "./components/ai/workspace/AIWorkspaceUnavailableState";
import { AIWorkspaceLoadingState } from "./components/ai/workspace/AIWorkspaceLoadingState";
import { AIWorkspaceExportSuccessBanner } from "./components/ai/workspace/AIWorkspaceExportSuccessBanner";
import { AIWorkspaceErrorBanner } from "./components/ai/workspace/AIWorkspaceErrorBanner";
import { AIWorkspaceAttachmentTray } from "./components/ai/workspace/AIWorkspaceAttachmentTray";
import { AIWorkspaceSidebar } from "./components/ai/workspace/AIWorkspaceSidebar";
import { AIWorkspaceHeader } from "./components/ai/workspace/AIWorkspaceHeader";
import { AIWorkspaceMessageList } from "./components/ai/workspace/AIWorkspaceMessageList";
import type { AIWorkspaceMessageListHandle } from "./components/ai/workspace/AIWorkspaceMessageList";
import { AIWorkspaceComposer } from "./components/ai/workspace/AIWorkspaceComposer";
import {
  calculateContextBudget,
  buildHistoryBudget,
  truncateAttachmentContent,
} from "../shared/ai/contextBudget";
import { filterSlashCommands } from "./components/ai/workspace/slash/slashCommands";
import { useAIWorkspaceExport } from "./hooks/useAIWorkspaceExport";
import { useAIWorkspaceSearch } from "./hooks/useAIWorkspaceSearch";
import { useAIWorkspaceContextMenu } from "./hooks/useAIWorkspaceContextMenu";
import { useCopyFeedback } from "./hooks/useCopyFeedback";
import { consumePendingPrompt } from "./lib/pendingPrompt";

// ── Component ─────────────────────────────────────────────────────────────────

export function AIWorkspaceWindow() {
  const { workspaceId, label } = getUrlParams();
  const effectiveWorkspaceId: number | null =
    workspaceId > 0 ? workspaceId : null;

  // ── State ────────────────────────────────────────────────────────────────

  // Conversation list
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(true);

  // Sidebar
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [openConversationMenuId, setOpenConversationMenuId] = useState<string | null>(null);

  // Chat
  const [messages, setMessages] = useState<AIConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamId, setStreamId] = useState<string | null>(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [context, setContext] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  // Phase 2-D-2: Conversation usage summary
  const [conversationUsage, setConversationUsage] = useState<ConversationUsageSummary | null>(null);

  // Phase AI-Chat-Enhanced Sprint 3: Bookmark & Pin
  const [bookmarkPanelOpen, setBookmarkPanelOpen] = useState(false);

  // Phase AI-Chat-Enhanced Sprint 6: Context toggles
  const [includeWorkspaceContext, setIncludeWorkspaceContext] = useState(true)
  const [includeHistoryContext, setIncludeHistoryContext] = useState(true)

  // Knowledge Vault reference picker — replaces old includeVaultContext toggle
  const [selectedVaultItemIds, setSelectedVaultItemIds] = useState<string[]>([])
  const [selectedVaultItemTitles, setSelectedVaultItemTitles] = useState<string[]>([])
  const [vaultPickerOpen, setVaultPickerOpen] = useState(false)
  const [vaultItemsForPicker, setVaultItemsForPicker] = useState<VaultItem[]>([])
  const [loadingVaultPicker, setLoadingVaultPicker] = useState(false)

  // Phase 2-D-3: Model switching
  const [selectedModel, setSelectedModel] = useState("deepseek-chat");
  const [customModel, setCustomModel] = useState<string | undefined>(undefined);
  const configuredModels = useMemo(
    () => getAvailableModels(customModel),
    [customModel]
  );
  const currentModelOption = useMemo(
    () => configuredModels.find((m) => m.model === selectedModel),
    [configuredModels, selectedModel]
  );
  const supportsVision = currentModelOption?.supportsVision ?? false;
  const pinnedConversations = useMemo(
    () => conversations.filter((item) => item.conversation.isPinned),
    [conversations]
  );
  const recentConversations = useMemo(
    () => conversations.filter((item) => !item.conversation.isPinned),
    [conversations]
  );

  // ── Copy feedback (extracted hook) ──────────────────────────────────────
  const { copiedKey, copy: handleCopyMessage } = useCopyFeedback(2000);

  const messageListRef = useRef<AIWorkspaceMessageListHandle>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const doneHandledRef = useRef<Set<string>>(new Set());
  const streamingContentRef = useRef("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Phase Vault-References: map assistant message IDs → vault titles used when sending
  const [responseVaultRefs, setResponseVaultRefs] = useState<Record<string, VaultRefInfo>>({});
  const pendingVaultRefInfoRef = useRef<VaultRefInfo>({ ids: [], titles: [] });

  // Phase Vault-Save: per-message save status
  const [messageSaveStatusMap, setMessageSaveStatusMap] = useState<Map<string, VaultSaveStatus>>(
    () => new Map(),
  );

  // ── Phase AI-Chat-Enhanced Sprint 2: Slash command state ───────────────
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [activeSlashIndex, setActiveSlashIndex] = useState(0);

  const filteredSlashCommands = useMemo(
    () => filterSlashCommands(slashQuery),
    [slashQuery]
  );

  // ── Extracted hooks ───────────────────────────────────────────────────

  const {
    state: { exportMenuOpen, exporting, exportSuccess },
    refs: { exportMenuRef },
    actions: { openExportMenu, toggleExportMenu, clearExportSuccess, handleExport },
  } = useAIWorkspaceExport({
    activeConversationId,
    onError: setError,
  });

  const {
    searchQuery,
    searchResults,
    isSearching,
    handleSearchInput,
  } = useAIWorkspaceSearch({
    effectiveWorkspaceId,
  });

  const {
    contextMenuOpen,
    contextMenuRef,
    toggleContextMenu,
  } = useAIWorkspaceContextMenu();

  const vaultPickerRef = useRef<HTMLDivElement>(null);

  // ── Slash command handlers ───────────────────────────────────────────

  const handleSlashSelect = useCallback(
    (commandId: string) => {
      setSlashMenuOpen(false);
      setSlashQuery("");
      setInput("");
      switch (commandId) {
        case "clear": {
          // clear: delete all messages in current conversation
          if (activeConversationId) {
            window.workspace.aiConversation
              .deleteMessages(activeConversationId)
              .then(() => {
                setMessages([]);
                setConversationUsage(null);
              })
              .catch((err) => console.warn("Failed to clear messages:", err));
          }
          break;
        }
        case "save":
          setError("保存功能即将推出");
          break;
        case "export":
          openExportMenu();
          break;
        case "analyze":
          setError("分析功能即将推出");
          break;
      }
    },
    [activeConversationId, openExportMenu]
  );

  const handleComposerChange = useCallback((value: string) => {
    if (value.startsWith("/")) {
      setSlashMenuOpen(true);
      setSlashQuery(value.slice(1));
      setActiveSlashIndex(0);
    } else {
      setSlashMenuOpen(false);
      setSlashQuery("");
    }
    setInput(value);
  }, []);

  // ── Vault picker helpers ────────────────────────────────────────────────

  const handleOpenVaultPicker = useCallback(async () => {
    setVaultPickerOpen(true);
    if (vaultItemsForPicker.length === 0 && !loadingVaultPicker) {
      setLoadingVaultPicker(true);
      try {
        const items = await window.workspace.vaultList();
        // Show most recent 20 items
        const recent = [...items]
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
          .slice(0, 20);
        setVaultItemsForPicker(recent);
      } catch (err) {
        console.warn("Failed to load vault items for picker:", err);
      } finally {
        setLoadingVaultPicker(false);
      }
    }
  }, [vaultItemsForPicker.length, loadingVaultPicker]);

  const handleToggleVaultItem = useCallback(async (itemId: string) => {
    setSelectedVaultItemIds((prev) => {
      const isSelected = prev.includes(itemId);
      const next = isSelected
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId].slice(0, 5); // cap at 5
      return next;
    });
    // Close picker immediately after selection/deselection
    setVaultPickerOpen(false);
  }, []);

  // Resolve vault item titles when selection changes
  useEffect(() => {
    if (selectedVaultItemIds.length === 0) {
      setSelectedVaultItemTitles([]);
      return;
    }
    window.workspace.vaultGetBatch(selectedVaultItemIds)
      .then((items) => {
        setSelectedVaultItemTitles(items.map((item) => item.title));
      })
      .catch((err) => {
        console.warn("Failed to resolve vault item titles:", err);
        setSelectedVaultItemTitles([]);
      });
  }, [selectedVaultItemIds]);

  const handleClearAllVaultItems = useCallback(() => {
    setSelectedVaultItemIds([]);
  }, []);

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

      if (includeWorkspaceContext) {
        try {
          const ctx = await window.workspace.buildWorkspaceContext(
            effectiveWorkspaceId,
            selectedVaultItemIds.length > 0
              ? { vaultItemIds: selectedVaultItemIds }
              : undefined
          );
          if (ctx && ctx.prompt) {
            setContext(ctx.prompt);
          }
        } catch (err) {
          console.warn("Failed to build workspace context:", err);
        }
      } else {
        setContext("");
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
          streamingContentRef.current += (chunk.content ?? "");
          setStreamingContent((prev) => prev + (chunk.content ?? ""));
        }

        if (chunk.done) {
          // Guard: prevent duplicate completion handling for the same streamId
          // This protects against multiple listeners (e.g. React StrictMode double-mount)
          if (doneHandledRef.current.has(chunk.streamId)) return;
          doneHandledRef.current.add(chunk.streamId);

          const finalContent = chunk.fullContent ?? streamingContentRef.current;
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
                // Phase Vault-References: map assistant message ID → VaultRefInfo used
                const { ids, titles } = pendingVaultRefInfoRef.current;
                if (ids.length > 0 && saved.id) {
                  setResponseVaultRefs((prev) => ({
                    ...prev,
                    [saved.id]: { ids: [...ids], titles: [...titles] },
                  }));
                  pendingVaultRefInfoRef.current = { ids: [], titles: [] };
                }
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
    // Reset done guard when a new stream starts (cleanup old refs periodically)
    doneHandledRef.current = new Set();

    // ── Consume pending prompt (from PromptWorkflowBuilder handoff) ──
    // Runs after initial load is complete, so conversations + active are ready.
    const pending = consumePendingPrompt();
    if (pending) {
      if (pending.mode === "new") {
        // Create a new conversation, then fill input with the prompt
        window.workspace.aiConversation
          .create(effectiveWorkspaceId, "新对话", selectedModel)
          .then((conv) => {
            setConversations((prev) => [
              ...prev,
              { conversation: conv, messages: [] },
            ]);
            setActiveConversationId(conv.id);
            setMessages([]);
            setConversationUsage(null);
            // Fill input box — DO NOT auto-send
            setInput(pending.text);
          })
          .catch((err) => {
            console.warn("Failed to create conversation for pending prompt:", err);
            // Fall back: just fill input on current conversation
            setInput(pending.text);
          });
      } else if (pending.mode === "current") {
        if (activeConversationId) {
          // Fill input box on existing conversation — DO NOT auto-send
          setInput(pending.text);
        } else {
          // No active conversation: create a new draft chat
          window.workspace.aiConversation
            .create(effectiveWorkspaceId, "新对话", selectedModel)
            .then((conv) => {
              setConversations((prev) => [
                ...prev,
                { conversation: conv, messages: [] },
              ]);
              setActiveConversationId(conv.id);
              setMessages([]);
              setConversationUsage(null);
              setInput(pending.text);
            })
            .catch((err) => {
              console.warn("Failed to create conversation for pending prompt:", err);
              setInput(pending.text);
            });
        }
      }
    }

    // ── Listen for "Save to Knowledge Base" from header button ──
    function handleSaveConversationToVault() {
      const convId = activeConversationIdRef.current;
      if (!convId) return;
      // Use setTimeout to avoid setState during render
      setTimeout(async () => {
        try {
          const conv = await window.workspace.aiConversation.get(convId);
          if (!conv) return;
          const msgs = await window.workspace.aiConversation.listMessages(convId);
          if (msgs.length === 0) return;

          // Build a clean summary: key questions and answers
          const assistantMsgs = msgs.filter((m) => m.role === "assistant" && m.content.length > 0);
          if (assistantMsgs.length === 0) {
            setError("没有可保存的 AI 回复内容。");
            return;
          }

          // Format as a consolidated note
          const lines: string[] = [];
          lines.push(`# 对话：${conv.title || "AI Workbench 对话"}`);
          lines.push(`> 保存时间：${new Date().toLocaleString("zh-CN")}`);
          lines.push(`> 模型：${conv.model || "deepseek-chat"}`);
          lines.push(`> 共 ${msgs.length} 条消息\n\n---\n\n`);
          let lastRole = "";
          for (const msg of msgs) {
            const roleLabel = msg.role === "user" ? "## 用户" : "## AI";
            if (roleLabel !== lastRole) {
              lines.push(`${roleLabel}\n\n`);
              lastRole = roleLabel;
            }
            lines.push(msg.content + "\n\n");
          }

          const fullContent = lines.join("");

          // Auto-title: use conversation title + date
          const dateStr = new Date().toLocaleDateString("zh-CN");
          const autoTitle = `${conv.title || "AI Workbench 对话"} · ${dateStr}`;

          // Save to vault as a note
          const saved = await window.workspace.vaultAddNote(autoTitle, fullContent);
          if (saved) {
            // Auto-generate tags: model + "ai-conversation"
            const modelTag = conv.model || "deepseek-chat";
            await window.workspace.vaultUpdate(saved.id, {
              tags: [modelTag, "AI 对话"],
            }).catch(() => {});

            setError(null);
            // Show success toast
            setSuccessToast(`已保存「${autoTitle}」到知识库`);
          } else {
            setError("保存到知识库失败，请重试。");
          }
        } catch (err) {
          console.warn("Failed to save conversation to vault:", err);
          setError(err instanceof Error ? err.message : "保存到知识库失败");
        }
      }, 0);
    }

    window.addEventListener("save-conversation-to-vault", handleSaveConversationToVault);

    return () => {
      // Remove custom event listener
      window.removeEventListener("save-conversation-to-vault", handleSaveConversationToVault);
      // Properly call the unsubscribe function (not .unsubscribe() — unsub is a bare function)
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      doneHandledRef.current = new Set();
    };
  }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Rebuild context when vault selection or workspace context toggle changes ─
  useEffect(() => {
    if (loading) return; // Skip during initial load

    if (includeWorkspaceContext) {
      window.workspace.buildWorkspaceContext(
        effectiveWorkspaceId,
        selectedVaultItemIds.length > 0
          ? { vaultItemIds: selectedVaultItemIds }
          : undefined
      ).then((ctx) => {
        if (ctx?.prompt) setContext(ctx.prompt);
      }).catch((err) => {
        console.warn("Failed to rebuild context:", err);
      });
    } else {
      setContext("");
    }
  }, [selectedVaultItemIds, includeWorkspaceContext]);

  // ── Ref for active conversation ID (for stream callback) ───────────────

  const activeConversationIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // ── Scroll to bottom when messages change or streaming ─────────────────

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
      clearExportSuccess();
    },
    [activeConversationId, loadConversations, loadConversationUsage, clearExportSuccess]
  );

  const handleSearchResultClick = useCallback(
    (convId: string) => {
      void switchConversation(convId);
    },
    [switchConversation]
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
      clearExportSuccess();
    } catch (err) {
      console.warn("Failed to create conversation:", err);
    }
  }, [effectiveWorkspaceId, activeConversationId, clearExportSuccess]);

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
      setOpenConversationMenuId(null);
    },
    [activeConversationId, conversations, loadConversationUsage]
  );

  const handleTogglePin = useCallback(
    async (e: React.MouseEvent, convId: string, isPinned: boolean) => {
      e.stopPropagation();
      try {
        const updated = isPinned
          ? await window.workspace.aiConversation.pin(convId)
          : await window.workspace.aiConversation.unpin(convId);
        setConversations((prev) =>
          prev.map((item) =>
            item.conversation.id === updated.id
              ? { ...item, conversation: updated }
              : item
          )
        );
      } catch (err) {
        console.warn("Failed to update pinned conversation:", err);
      }
    },
    []
  );

  const handleOpenMenu = useCallback((convId: string) => {
    setOpenConversationMenuId(convId);
  }, []);

  // ── Phase AI-Chat-Enhanced Sprint 3: Bookmark & Pin handlers ────────────

  const handleBookmarkMessage = useCallback(
    async (messageId: string, bookmarked: boolean) => {
      try {
        if (bookmarked) {
          await window.workspace.aiConversation.bookmarkMessage(messageId);
        } else {
          await window.workspace.aiConversation.unbookmarkMessage(messageId);
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, isBookmarked: bookmarked } : m
          )
        );
      } catch (err) {
        console.warn("Failed to toggle bookmark:", err);
      }
    },
    []
  );

  const handlePinMessage = useCallback(
    async (messageId: string, pinned: boolean) => {
      try {
        if (pinned) {
          await window.workspace.aiConversation.pinMessage(messageId);
        } else {
          await window.workspace.aiConversation.unpinMessage(messageId);
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, isPinned: pinned } : m
          )
        );
      } catch (err) {
        console.warn("Failed to toggle pin:", err);
      }
    },
    []
  );

  const handleScrollToMessage = useCallback((messageId: string) => {
    messageListRef.current?.scrollToMessage(messageId);
  }, []);

  // ── Derived bookmark/pin lists ───────────────────────────────────────────

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.isPinned),
    [messages]
  );

  const bookmarkedMessages = useMemo(
    () => messages.filter((m) => m.isBookmarked),
    [messages]
  );

  // ── Context hint for composer ──────────────────────────────────────────
  const contextHint = useMemo(() => {
    const vaultCount = selectedVaultItemIds.length;
    const vaultPart = vaultCount > 0 ? `知识库 ${vaultCount} 项` : "知识库 0 项";
    if (!includeHistoryContext) {
      return `无历史 · ${vaultPart} · 动态窗口`;
    }
    if (messages.length === 0) {
      return `历史 0 条 · ${vaultPart} · 动态窗口`;
    }
    return `历史 ${messages.length} 条 · ${vaultPart} · 动态窗口`;
  }, [messages.length, selectedVaultItemIds, includeHistoryContext]);

  // ── Send message / start streaming ─────────────────────────────────────

  // Phase Vault-References: open a vault note by ID
  // TODO: Wire to IPC when vault focus/select API is available in preload
  const handleVaultRefClick = useCallback((_vaultItemIds: string[]) => {
    // Placeholder: actual vault opening needs IPC additions (out of scope)
  }, []);

  // ── Save assistant message to Vault ───────────────────────────────────

  /**
   * Generate a clean Vault note title from assistant output content.
   * - Strips markdown formatting (headers, blockquotes, list markers, inline styles)
   * - Uses the first meaningful non-empty line
   * - Truncates to ~30 CJK characters or ~60 ASCII characters
   * - Falls back to "AI 输出"
   * - Never includes dates, timestamps, conversation IDs, or UUIDs
   */
  function generateVaultNoteTitle(content: string): string {
    const lines = content.split("\n");
    const cleanLine = (line: string): string =>
      line
        .replace(/^#{1,6}\s+/, "")   // strip markdown headers
        .replace(/^>\s*/, "")         // strip blockquote
        .replace(/^[-*+]\s+/, "")     // strip unordered list markers
        .replace(/^\d+\.\s+/, "")     // strip ordered list markers
        .replace(/[*_~`]+/g, "")      // strip inline formatting
        .trim();

    for (const rawLine of lines) {
      const cleaned = cleanLine(rawLine);
      if (cleaned.length > 0) {
        // Use byte-aware truncation: 60 ASCII chars or 30 CJK-ish wide chars
        const maxLen = /^[\x00-\x7F]*$/.test(cleaned) ? 60 : 30;
        return cleaned.length > maxLen
          ? cleaned.slice(0, maxLen) + "…"
          : cleaned;
      }
    }
    return "AI 输出";
  }

  const handleSaveMessageToVault = useCallback(
    async (messageId: string, content: string) => {
      // Guard: if already saved or saving, skip
      const currentStatus = messageSaveStatusMap.get(messageId);
      if (currentStatus === "saved" || currentStatus === "saving") return;

      // Mark as saving
      setMessageSaveStatusMap((prev) => {
        const next = new Map(prev);
        next.set(messageId, "saving");
        return next;
      });

      try {
        const title = generateVaultNoteTitle(content);

        // Save clean content — no metadata header prepended.
        // Model / conversation source is stored in tags when available.
        const saved = await window.workspace.vaultAddNote(title, content);

        if (saved) {
          // Attach model tag as metadata (best-effort, non-blocking)
          if (selectedModel && saved.id) {
            window.workspace.vaultUpdate(saved.id, { tags: [selectedModel] }).catch(() => {
              // tag update is optional
            });
          }

          setMessageSaveStatusMap((prev) => {
            const next = new Map(prev);
            next.set(messageId, "saved");
            return next;
          });
        } else {
          setMessageSaveStatusMap((prev) => {
            const next = new Map(prev);
            next.set(messageId, "failed");
            return next;
          });
        }
      } catch (err) {
        console.warn("Failed to save message to vault:", err);
        setMessageSaveStatusMap((prev) => {
          const next = new Map(prev);
          next.set(messageId, "failed");
          return next;
        });
      }
    },
    [messageSaveStatusMap, selectedModel],
  );

  // ── Handle block-level save — update parent message status ────────────
  const handleBlockSavedToVault = useCallback(
    (messageId: string) => {
      setMessageSaveStatusMap((prev) => {
        // Only update if not already explicitly saved
        if (prev.get(messageId) === "saved") return prev;
        const next = new Map(prev);
        next.set(messageId, "saved");
        return next;
      });
    },
    [],
  );

  // ── Send message / start streaming ─────────────────────────────────────

  const handleSend = useCallback(async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && attachments.length === 0) return;
    if (streaming) return;

    setError(null);

    // Phase Vault-References: snapshot vault IDs + titles at send time
    // so the pending assistant response can show which references were used
    pendingVaultRefInfoRef.current = {
      ids: [...selectedVaultItemIds],
      titles: [...selectedVaultItemTitles],
    };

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

    // ── Resolve vault items at send time and rebuild context ──────────
    let effectiveContext = context;
    if (selectedVaultItemIds.length > 0) {
      try {
        const ctx = await window.workspace.buildWorkspaceContext(
          effectiveWorkspaceId,
          { vaultItemIds: selectedVaultItemIds }
        );
        if (ctx?.prompt) {
          effectiveContext = ctx.prompt;
        }
      } catch (err) {
        console.warn("Failed to rebuild context at send time, using stale context:", err);
      }
    }
    // ── End vault resolution ─────────────────────────────────────────

    // Final-layer vision guard: filter image attachments before building the request.
    // This is defense-in-depth — the UI already blocks adding images for text-only models,
    // but this ensures no image content ever reaches the provider regardless of how
    // attachments were added (restored state, future code paths, etc.).
    let effectiveAttachments = attachments;
    if (!supportsVision) {
      const filteredOut = attachments.filter((a) => a.category === "image");
      if (filteredOut.length > 0) {
        effectiveAttachments = attachments.filter((a) => a.category !== "image");
        setError("当前模型不支持图片理解，已忽略图片内容。");
      }
    }

    // Calculate context budget for attachment content
    const existingMessagesChars = messages.reduce(
      (sum, m) => sum + m.content.length,
      0
    );
    const systemPromptChars = effectiveContext.length;
    const budget = calculateContextBudget(
      currentModelOption?.contextWindow ?? null,
      existingMessagesChars,
      systemPromptChars
    );

    let userContent = text;
    if (effectiveAttachments.length > 0) {
      const effectiveBudget = budget.attachmentBudget > 0
        ? Math.floor(budget.attachmentBudget / effectiveAttachments.length)
        : 0;

      const attachmentTexts = effectiveAttachments.map((a) => {
        const raw = a.parsedText ?? a.previewText ?? "";
        const body = effectiveBudget > 0
          ? truncateAttachmentContent(raw, effectiveBudget)
          : raw.slice(0, 2000);
        return `[附件: ${a.name}]\n${body}`;
      });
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

    // Phase Dynamic History Budget Step 1: model-aware history trimming
    const historyMessages = messages.map(
      (m): AIMessage => ({ role: m.role, content: m.content })
    );
    const budgetedHistory = includeHistoryContext
      ? buildHistoryBudget(
          historyMessages,
          effectiveContext,
          userContent,
          currentModelOption?.contextWindow ?? null
        )
      : [];
    const updatedMessages: AIMessage[] = [
      ...budgetedHistory,
      { role: "user" as const, content: userContent },
    ];

    setStreaming(true);
    setStreamingContent("");

    try {
      const { streamId: sid } = await window.workspace.aiWorkspace.startStream(
        updatedMessages,
        effectiveContext,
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
    selectedVaultItemIds,
    effectiveWorkspaceId,
    activeConversationId,
    conversations,
    selectedModel,
    includeHistoryContext,
    currentModelOption,
  ]);

  // ── Stop generation ─────────────────────────────────────────────────────

  const handleStop = useCallback(async () => {
    if (streamId) {
      await window.workspace.aiWorkspace.stopStream(streamId);
      const currentContent = streamingContentRef.current;
      if (currentContent) {
        const partialContent = currentContent + "\n\n[生成已停止]";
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
          streamingContentRef.current = "";
    }
  }, [streamId, loadConversations, loadConversationUsage]);

  // ── File picker ─────────────────────────────────────────────────────────

  const handlePickFiles = useCallback(async () => {
    try {
      const filePaths = await window.workspace.aiWorkspace.pickFiles();
      for (const fp of filePaths) {
        const result = await window.workspace.aiWorkspace.parseAttachment(fp);
        // Vision hard-block: reject images when model doesn't support vision
        if (result.category === "image" && !supportsVision) {
          setError(
            "当前模型不支持图片识别，请切换到支持视觉的模型（如 GPT-4o、Claude）后重试"
          );
          continue;
        }
        if (result.status === "ready") {
          setAttachments((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              name: result.name,
              path: result.path,
              mimeType: result.mimeType,
              extension: result.name.split(".").pop()?.toLowerCase(),
              category: result.category,
              sizeBytes: result.sizeBytes,
              status: result.status,
              parsedText: result.parsedText,
              previewText: result.previewText,
              base64Data: result.base64Data,
              error: result.error,
            },
          ]);
        } else {
          setAttachments((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              name: result.name,
              path: result.path,
              mimeType: result.mimeType,
              extension: result.name.split(".").pop()?.toLowerCase(),
              category: result.category,
              sizeBytes: result.sizeBytes,
              status: result.status,
              parsedText: result.parsedText,
              previewText: result.previewText,
              base64Data: result.base64Data,
              error: result.error,
            },
          ]);
        }
      }
    } catch (err) {
      console.warn("File pick failed:", err);
    }
  }, [supportsVision]);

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
        // Vision hard-block
        if (result.category === "image" && !supportsVision) {
          setError(
            "当前模型不支持图片识别，请切换到支持视觉的模型（如 GPT-4o、Claude）后重试"
          );
          continue;
        }
        if (result.status === "ready") {
          setAttachments((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              name: result.name,
              path: result.path,
              mimeType: result.mimeType,
              extension: result.name.split(".").pop()?.toLowerCase(),
              category: result.category,
              sizeBytes: result.sizeBytes,
              status: result.status,
              parsedText: result.parsedText,
              previewText: result.previewText,
              base64Data: result.base64Data,
              error: result.error,
            },
          ]);
        } else {
          setAttachments((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              name: result.name,
              path: result.path,
              mimeType: result.mimeType,
              extension: result.name.split(".").pop()?.toLowerCase(),
              category: result.category,
              sizeBytes: result.sizeBytes,
              status: result.status,
              parsedText: result.parsedText,
              previewText: result.previewText,
              base64Data: result.base64Data,
              error: result.error,
            },
          ]);
        }
      } else {
        setAttachments((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            name: file.name,
            path: "",
            mimeType: file.type || undefined,
            extension: file.name.split(".").pop()?.toLowerCase(),
            category: "unsupported" as const,
            sizeBytes: file.size,
            status: "unsupported" as const,
            previewText: `[拖放文件: ${file.name}, ${(file.size / 1024).toFixed(1)} KB]`,
          },
        ]);
      }
    }
  }, [supportsVision]);

  // ── Remove attachment ───────────────────────────────────────────────────

  const removeAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // ── Key handler ─────────────────────────────────────────────────────────

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Slash menu keyboard navigation
      if (slashMenuOpen) {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setActiveSlashIndex((prev) =>
            prev <= 0 ? filteredSlashCommands.length - 1 : prev - 1
          );
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActiveSlashIndex((prev) =>
            prev >= filteredSlashCommands.length - 1 ? 0 : prev + 1
          );
          return;
        }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (filteredSlashCommands[activeSlashIndex]) {
            handleSlashSelect(filteredSlashCommands[activeSlashIndex].id);
          }
          return;
        }
        if (e.key === "Tab") {
          e.preventDefault();
          if (filteredSlashCommands[activeSlashIndex]) {
            handleSlashSelect(filteredSlashCommands[activeSlashIndex].id);
          }
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setSlashMenuOpen(false);
          setSlashQuery("");
          return;
        }
        // Shift+Enter: do not intercept (preserve newline)
        if (e.key === "Enter" && e.shiftKey) {
          return;
        }
        // All other keys: do not intercept
        return;
      }

      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void handleSend();
      }
    },
    [handleSend, slashMenuOpen, filteredSlashCommands, activeSlashIndex, handleSlashSelect]
  );

  // ── Phase Vault-References: convert Record to Map for efficient lookup ──
  // Moved before the loading guard to avoid hook ordering violation
  // when loading flips from true → false.
  const vaultReferencesMap = useMemo(
    () => new Map(Object.entries(responseVaultRefs)),
    [responseVaultRefs],
  );

  if (loading) {
    return <AIWorkspaceLoadingState />;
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
      <AIWorkspaceSidebar
        sidebarOpen={sidebarOpen}
        conversations={conversations}
        pinnedConversations={pinnedConversations}
        recentConversations={recentConversations}
        loadingConversations={loadingConversations}
        activeConversationId={activeConversationId}
        renamingId={renamingId}
        renameValue={renameValue}
        openConversationMenuId={openConversationMenuId}
        conversationExportMenuId={null}
        exporting={false}
        searchQuery={searchQuery}
        searchResults={searchResults}
        isSearching={isSearching}
        onSearchInput={handleSearchInput}
        onSearchResultClick={handleSearchResultClick}
        onToggleSidebar={() => setSidebarOpen(false)}
        onNewConversation={handleNewConversation}
        onSwitchConversation={switchConversation}
        onRenameValueChange={setRenameValue}
        onStartRename={handleStartRename}
        onConfirmRename={handleConfirmRename}
        onRenameKeyDown={handleRenameKeyDown}
        onDeleteConfirm={handleDeleteConfirm}
        onTogglePin={handleTogglePin}
        onOpenMenu={handleOpenMenu}
        onCloseConversationMenu={() => setOpenConversationMenuId(null)}
        onExport={handleExport}
        renameInputRef={renameInputRef}
      />

      {/* ── Main Chat Area ── */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Chat Header */}
        <AIWorkspaceHeader
          sidebarOpen={sidebarOpen}
          activeConversationId={activeConversationId}
          conversations={conversations}
          conversationUsage={conversationUsage}
          label={label}
          selectedModel={selectedModel}
          configuredModels={configuredModels}
          messagesCount={messages.length}
          currentTask={(() => {
            const userPinned = pinnedMessages.filter((m) => m.role === "user");
            const task = userPinned.length > 0 ? userPinned[userPinned.length - 1] : null;
            return task ? task.content.replace(/\n/g, " ").trim().slice(0, 60) : null;
          })()}
          exporting={exporting}
          exportMenuOpen={exportMenuOpen}
          bookmarkPanelOpen={bookmarkPanelOpen}
          bookmarkedMessages={bookmarkedMessages}
          onToggleSidebar={() => setSidebarOpen(true)}
          onModelChange={handleModelChange}
          onExportMenuToggle={toggleExportMenu}
          onExport={(format) => void handleExport(format)}
          exportMenuRef={exportMenuRef}
          onOpenBookmarkPanel={() => setBookmarkPanelOpen(true)}
          onCloseBookmarkPanel={() => setBookmarkPanelOpen(false)}
          onBookmarkItemClick={handleScrollToMessage}
          includeWorkspaceContext={includeWorkspaceContext}
          includeVaultContext={selectedVaultItemIds.length > 0}
          includeHistoryContext={includeHistoryContext}
          onToggleWorkspaceContext={() => setIncludeWorkspaceContext((v) => !v)}
          onToggleVaultContext={handleOpenVaultPicker}
          onToggleHistoryContext={() => setIncludeHistoryContext((v) => !v)}
          vaultPickerOpen={vaultPickerOpen}
          vaultItemsForPicker={vaultItemsForPicker}
          loadingVaultPicker={loadingVaultPicker}
          selectedVaultItemIds={selectedVaultItemIds}
          vaultPickerRef={vaultPickerRef as React.RefObject<HTMLDivElement | null>}
          onCloseVaultPicker={() => setVaultPickerOpen(false)}
          onToggleVaultItem={handleToggleVaultItem}
          onClearAllVaultItems={handleClearAllVaultItems}
          contextMenuOpen={contextMenuOpen}
          onContextMenuToggle={toggleContextMenu}
          contextMenuRef={contextMenuRef}
        />

        {/* Export Success Banner */}
        {exportSuccess && (
          <AIWorkspaceExportSuccessBanner message={exportSuccess} />
        )}

        {/* Knowledge Base Save Success Toast */}
        {successToast && (
          <div className="flex items-center justify-between px-4 py-2 bg-emerald-50 dark:bg-emerald-900/30 border-b border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-2">
              <Archive size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs text-emerald-800 dark:text-emerald-200">{successToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessToast(null)}
              className="h-5 w-5 flex items-center justify-center rounded hover:bg-emerald-200 dark:hover:bg-emerald-800 text-emerald-600 dark:text-emerald-400 bg-transparent border-none p-0 cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {/* Messages Area */}
        <AIWorkspaceMessageList
          ref={messageListRef}
          messages={messages}
          streaming={streaming}
          streamingContent={streamingContent}
          activeConversationId={activeConversationId}
          copiedMessageId={copiedKey as string | null}
          onCopyMessage={handleCopyMessage}
          onBookmarkMessage={handleBookmarkMessage}
          onPinMessage={handlePinMessage}
          pinnedMessages={pinnedMessages}
          onPinnedMessageClick={handleScrollToMessage}
          vaultReferences={vaultReferencesMap}
          onVaultReferenceClick={handleVaultRefClick}
          onSaveMessageToVault={handleSaveMessageToVault}
          messageSaveStatusMap={messageSaveStatusMap}
          onBlockSavedToVault={handleBlockSavedToVault}
        />

        {/* Error Banner */}
        {error && (
          <AIWorkspaceErrorBanner error={error} onDismiss={() => setError(null)} />
        )}

        {/* Attachments */}
        <AIWorkspaceAttachmentTray attachments={attachments} onRemove={removeAttachment} />

        {/* Input Area */}
        <AIWorkspaceComposer
          streaming={streaming}
          sending={false}
          composerValue={input}
          attachments={attachments}
          dragOver={dragOver}
          canAcceptImages={supportsVision}
          slashMenuOpen={slashMenuOpen}
          slashCommands={filteredSlashCommands}
          activeSlashIndex={activeSlashIndex}
          contextHint={contextHint}
          onSlashSelect={handleSlashSelect}
          onComposerChange={handleComposerChange}
          onKeyDown={handleKeyDown}
          onStopGeneration={handleStop}
          onSend={() => void handleSend()}
          onPickFiles={handlePickFiles}
          onRemoveAttachment={removeAttachment}
        />
      </div>
    </div>
  );
}