/**
 * AI IPC Handlers — thin delegation layer for AI-related IPC channels.
 *
 * Each handler is 1–5 lines; all business logic lives in the AI services layer.
 * This file is imported by main/ipc.ts to register handlers.
 */

import { app, ipcMain } from "electron";
import type { AIMessage } from "../../shared/ai/types";
import type { AiSettings, ChatMessage, VaultItem } from "../../shared/types";
import { getAiSettings, saveAiSettings } from "../aiSettings";
import { getActiveAiSettings } from "../aiProviderSettings";
import { VaultRepository } from "../../database/vaultRepository";
import { getAIClient, initAIClient } from "../services/ai/aiClient";
import { getAIContextManager } from "../services/ai/context";
import { extractFileContent } from "../services/fileContentAnalyzer";
import { analyzeContent, buildPromptFromAnalysis } from "../services/knowledgeAnalyzer";
import { resolveCapabilities, formatExtractionSummary } from "../../shared/knowledgeTypes";

export function registerAiHandlers(vaultRepo: VaultRepository): void {
  // ── AI Settings ─────────────────────────────────────────────────────────
  ipcMain.handle("ai:getSettings", () => getAiSettings(app.getPath("userData")));

  ipcMain.handle("ai:saveSettings", (_event, settings: AiSettings) =>
    saveAiSettings(app.getPath("userData"), settings)
  );

  // ── Legacy AI message (deprecated — delegates to AIClient) ──────────────
  ipcMain.handle(
    "ai:sendMessage",
    async (_event, messages: ChatMessage[], settings: AiSettings) => {
      const aiMessages: AIMessage[] = messages.map((m) => ({
        role: m.role === "system" ? "system" : m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      }));
      const client = getAIClient();
      const response = await client.send(aiMessages, {
        apiKey: settings.apiKey,
        baseUrl: settings.baseUrl,
        model: settings.model || "deepseek-chat",
      });
      return response.content;
    }
  );

  // ── Unified AI client: send messages ────────────────────────────────────
  ipcMain.handle("ai:sendChatMessage", async (_event, messages: AIMessage[]) => {
    const settings = await getActiveAiSettings(app.getPath("userData"));
    if (!settings.apiKey.trim()) throw new Error("请先配置 API Key");
    const client = getAIClient();
    const response = await client.send(messages, {
      apiKey: settings.apiKey,
      baseUrl: settings.baseUrl,
      model: settings.model,
    });
    return response.content;
  });

  // ── Unified AI client: ask (single message + optional system prompt) ────
  ipcMain.handle("ai:ask", async (_event, userMessage: string, systemPrompt?: string) => {
    const settings = await getActiveAiSettings(app.getPath("userData"));
    if (!settings.apiKey.trim()) throw new Error("请先配置 API Key");
    const client = getAIClient();
    const response = await client.ask(userMessage, {
      apiKey: settings.apiKey,
      baseUrl: settings.baseUrl,
      model: settings.model,
      systemPrompt: systemPrompt ?? undefined,
    });
    return response.content;
  });

  // ── Session management ──────────────────────────────────────────────────
  ipcMain.handle("ai:createSession", (_event, targetType: string, targetId: string, label?: string) => {
    const mgr = getAIContextManager();
    const target = targetType === "workspace"
      ? { type: "workspace" as const, workspaceId: Number(targetId) }
      : { type: "vaultItem" as const, itemId: targetId };
    const session = mgr.createSession(target, label);
    return serializeSession(session);
  });

  ipcMain.handle("ai:deleteSession", (_event, sessionId: string) => {
    const mgr = getAIContextManager();
    const target = parseTarget(sessionId);
    if (!target) return false;
    return mgr.deleteSession(target);
  });

  ipcMain.handle("ai:listSessions", (_event, targetType?: string) => {
    const mgr = getAIContextManager();
    const sessions = mgr.listSessions(targetType as "workspace" | "vaultItem" | undefined);
    return sessions.map(serializeSession);
  });

  ipcMain.handle("ai:getSession", (_event, sessionId: string) => {
    const mgr = getAIContextManager();
    const target = parseTarget(sessionId);
    if (!target) return null;
    const session = mgr.getSession(target);
    return session ? serializeSession(session) : null;
  });

  ipcMain.handle("ai:getOrCreateSession", (_event, targetType: string, targetId: string, label?: string) => {
    const mgr = getAIContextManager();
    const target = targetType === "workspace"
      ? { type: "workspace" as const, workspaceId: Number(targetId) }
      : { type: "vaultItem" as const, itemId: targetId };
    const session = mgr.getOrCreateSession(target, label);
    return serializeSession(session);
  });

  ipcMain.handle("ai:clearSession", (_event, sessionId: string) => {
    const mgr = getAIContextManager();
    const target = parseTarget(sessionId);
    if (target) mgr.clearMessages(target);
  });

  ipcMain.handle("ai:addMessage", (_event, sessionId: string, message: AIMessage) => {
    const mgr = getAIContextManager();
    const target = parseTarget(sessionId);
    if (!target) throw new Error(`无效的会话 ID: ${sessionId}`);
    const session = mgr.addMessage(target, message);
    return serializeSession(session);
  });

  ipcMain.handle("ai:getMessages", (_event, sessionId: string, limit?: number) => {
    const mgr = getAIContextManager();
    const target = parseTarget(sessionId);
    if (!target) return [];
    return mgr.getMessages(target, limit);
  });

  ipcMain.handle("ai:setMessages", (_event, sessionId: string, messages: AIMessage[]) => {
    const mgr = getAIContextManager();
    const target = parseTarget(sessionId);
    if (!target) throw new Error(`无效的会话 ID: ${sessionId}`);
    const session = mgr.setMessages(target, messages);
    return serializeSession(session);
  });

  ipcMain.handle("ai:getProvider", () => {
    const client = getAIClient();
    return client.provider;
  });

  ipcMain.handle("ai:updateSettings", async (_event, apiKey: string, baseUrl?: string, model?: string) => {
    const current = await getAiSettings(app.getPath("userData"));
    const settings: AiSettings = {
      apiKey: apiKey ?? current.apiKey,
      baseUrl: baseUrl ?? current.baseUrl,
      model: model ?? current.model,
    };
    await saveAiSettings(app.getPath("userData"), settings);
    const activeSettings = await getActiveAiSettings(app.getPath("userData"));
    initAIClient(activeSettings.provider as import("../../shared/ai/types").AIProvider);
  });

  // ── Streaming chat (for KnowledgeVaultPage) ─────────────────────────────
  const streamControllers = new Map<string, AbortController>();

  function generateStreamId(): string {
    return `ai_stream_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  ipcMain.handle(
    "ai:startStream",
    async (_event, messages: AIMessage[]) => {
      const settings = await getActiveAiSettings(app.getPath("userData"));
      if (!settings.apiKey.trim()) throw new Error("请先配置 API Key");

      const streamId = generateStreamId();
      const controller = new AbortController();
      streamControllers.set(streamId, controller);

      (async () => {
        try {
          const client = getAIClient();
          let fullContent = "";

          for await (const chunk of client.stream(messages, {
            apiKey: settings.apiKey,
            baseUrl: settings.baseUrl,
            model: settings.model || "deepseek-chat",
          })) {
            if (controller.signal.aborted) break;

            if (chunk.done) {
              if (_event.sender && !_event.sender.isDestroyed()) {
                _event.sender.send("ai:stream-chunk", {
                  streamId,
                  done: true,
                  fullContent,
                });
              }
            } else {
              fullContent += chunk.content;
              if (_event.sender && !_event.sender.isDestroyed()) {
                _event.sender.send("ai:stream-chunk", {
                  streamId,
                  content: chunk.content,
                  done: false,
                });
              }
            }
          }
        } catch (error: unknown) {
          if (_event.sender && !_event.sender.isDestroyed()) {
            const errMsg = error instanceof Error ? error.message : "流式响应失败";
            _event.sender.send("ai:stream-chunk", {
              streamId,
              error: errMsg,
              done: true,
            });
          }
        } finally {
          streamControllers.delete(streamId);
        }
      })();

      return { streamId };
    }
  );

  ipcMain.handle(
    "ai:stopStream",
    async (_event, streamId: string) => {
      const controller = streamControllers.get(streamId);
      if (controller) {
        controller.abort();
        streamControllers.delete(streamId);
        return { stopped: true };
      }
      return { stopped: false, reason: "stream not found" };
    }
  );

  // ── Vault: Ask AI about a vault item (streaming via vault:askAiStream) ──
  ipcMain.handle("vault:askAi", async (_event, itemId: string) => {
    const item = await vaultRepo.get(itemId);
    if (!item) throw new Error(`知识库条目 ${itemId} 不存在`);

    const settings = await getActiveAiSettings(app.getPath("userData"));
    if (!settings.apiKey.trim()) throw new Error("请先配置 API Key");

    const systemContent = "你是 Woden 的 AI 助手。用户要求你分析以下知识库条目并提供见解。\n\n请基于以下内容进行回答：";

    const itemContext = [
      `标题：${item.title}`,
      `类型：${item.type === "file" ? "文件" : item.type === "url" ? "网址" : "笔记"}`,
      `标签：${(item.tags ?? []).join("、") || "无"}`,
      // AI context limit — storage holds full text; 50K is the API send window only
      item.extractedText ? `\n内容：\n${item.extractedText.slice(0, 50000)}` : "",
    ].join("\n");

    const aiMessages: AIMessage[] = [
      { role: "system", content: systemContent },
      { role: "user", content: `请分析以下知识库条目并提供你的见解：\n\n${itemContext}` },
    ];

    const client = getAIClient();
    const response = await client.send(aiMessages, {
      apiKey: settings.apiKey,
      baseUrl: settings.baseUrl,
      model: settings.model || "deepseek-chat",
    });
    return response.content;
  });

  // ── Vault: Ask AI streaming with capability-aware analysis ─────────────
  //
  // This handler uses the Knowledge Base file understanding layer to:
  // 1. Extract structured content parts (text, images, audio, video) from the file
  // 2. Resolve the current model's capabilities (text, vision, audio, video)
  // 3. Match content parts against capabilities — only supported parts are sent
  // 4. Warn the user about skipped unsupported content
  // 5. Stream the AI response for supported content only
  //
  // Behavior depends on capability flags, NOT provider names.
  // Accepts an optional userRequest string for specific analysis queries.
  ipcMain.handle(
    "vault:askAiStream",
    async (_event, itemId: string, userRequest?: string) => {
      const item = await vaultRepo.get(itemId);
      if (!item) throw new Error(`知识库条目 ${itemId} 不存在`);

      const settings = await getActiveAiSettings(app.getPath("userData"));
      if (!settings.apiKey.trim()) throw new Error("请先配置 API Key");

      // ── 1. Resolve model capabilities ────────────────────────────────
      const capabilities = resolveCapabilities(settings.provider, settings.model);

      // ── 2. Extract structured content parts from the file or item ────
      //    For file items, we re-extract from the original file path.
      //    For notes/URLs, we use the stored extractedText.
      let extractionResult = await extractFileContent(
        item.type === "file" && item.sourcePath
          ? item.sourcePath
          : item.pathOrUrl || ""
      );

      //    If the file doesn't exist or can't be read, fall back to stored text
      if (!extractionResult.success || extractionResult.parts.length === 0) {
        extractionResult = {
          filePath: item.sourcePath || item.pathOrUrl || "",
          name: item.title,
          parts: item.extractedText
            ? [{ type: "text" as const, content: item.extractedText, source: item.title }]
            : [{ type: "unsupported" as const, reason: "未能提取到内容", source: item.title }],
          success: !!item.extractedText,
        };
      }

      // ── 3. Analyze content against model capabilities ────────────────
      const analysis = analyzeContent(extractionResult, capabilities);

      // ── 4. Build extraction summary for user display ─────────────────
      const summaryLines = formatExtractionSummary(extractionResult.parts, capabilities);
      const summary = summaryLines.length > 0
        ? `已提取：\n${summaryLines.join("\n")}`
        : "未能提取到任何可分析的内容。";

      // ── 5. Build system prompt with capability context ───────────────
      const systemContent = [
        "你是 Woden 的 AI 助手。用户要求你分析以下知识库条目。",
        analysis.warnings.length > 0
          ? `\n注意：${analysis.warnings.join(" ")}`
          : "",
        analysis.supportedParts.length > 0
          ? "\n基于文档内容回答用户的具体问题。"
          : "\n当前模型不支持分析此文件的内容类型，请告知用户需要切换支持对应能力的模型。",
      ].join("\n");

      // ── 6. Build content from supported parts only ───────────────────
      const promptContent = buildPromptFromAnalysis(analysis);

      const itemMeta = [
        `标题：${item.title}`,
        `类型：${item.type === "file" ? "文件" : item.type === "url" ? "网址" : "笔记"}`,
        `标签：${(item.tags ?? []).join("、") || "无"}`,
        // AI context limit — storage holds full text; 50K is the API send window only
        promptContent ? `\n内容：\n${promptContent.slice(0, 50000)}` : "",
      ].join("\n");

      // Build user message: include document context and user's specific request
      const userMessage = userRequest?.trim()
        ? `用户请求：${userRequest.trim()}\n\n文档内容：\n${itemMeta}`
        : `请分析以下知识库条目并提供你的见解：\n\n${itemMeta}`;

      const aiMessages: AIMessage[] = [
        { role: "system", content: systemContent },
        { role: "user", content: userMessage },
      ];

      const streamId = generateStreamId();
      const controller = new AbortController();
      streamControllers.set(streamId, controller);

      (async () => {
        try {
          // ── 7. Send extraction summary as initial metadata ───────────
          if (_event.sender && !_event.sender.isDestroyed()) {
            _event.sender.send("ai:stream-chunk", {
              streamId,
              extractionSummary: {
                summary,
                warnings: analysis.warnings,
                canAnalyze: analysis.canAnalyze,
                totalParts: extractionResult.parts.length,
                supportedParts: analysis.supportedParts.length,
                skippedParts: analysis.skippedParts.length,
              },
              done: false,
            });
          }

          // If no supported parts, we're done after sending the summary
          if (!analysis.canAnalyze || analysis.supportedParts.length === 0) {
            if (_event.sender && !_event.sender.isDestroyed()) {
              _event.sender.send("ai:stream-chunk", {
                streamId,
                done: true,
                fullContent: "",
              });
            }
            return;
          }

          // ── 8. Stream AI response ────────────────────────────────────
          const client = getAIClient();
          let fullContent = "";

          for await (const chunk of client.stream(aiMessages, {
            apiKey: settings.apiKey,
            baseUrl: settings.baseUrl,
            model: settings.model || "deepseek-chat",
          })) {
            if (controller.signal.aborted) break;

            if (chunk.done) {
              if (_event.sender && !_event.sender.isDestroyed()) {
                _event.sender.send("ai:stream-chunk", {
                  streamId,
                  done: true,
                  fullContent,
                });
              }
            } else {
              fullContent += chunk.content;
              if (_event.sender && !_event.sender.isDestroyed()) {
                _event.sender.send("ai:stream-chunk", {
                  streamId,
                  content: chunk.content,
                  done: false,
                });
              }
            }
          }
        } catch (error: unknown) {
          if (_event.sender && !_event.sender.isDestroyed()) {
            const errMsg = error instanceof Error ? error.message : "流式分析失败";
            _event.sender.send("ai:stream-chunk", {
              streamId,
              error: errMsg,
              done: true,
            });
          }
        } finally {
          streamControllers.delete(streamId);
        }
      })();

      return { streamId };
    }
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

type SessionTarget =
  | { type: "workspace"; workspaceId: number }
  | { type: "vaultItem"; itemId: string };

function parseTarget(sessionId: string): SessionTarget | null {
  const parts = sessionId.split(":");
  if (parts[0] === "ws") return { type: "workspace", workspaceId: Number(parts[1]) };
  if (parts[0] === "vi") return { type: "vaultItem", itemId: parts[1] };
  return null;
}

function serializeSession(session: ReturnType<ReturnType<typeof getAIContextManager>["getSession"]>): unknown {
  if (!session) return null;
  return {
    id: session.id,
    targetType: session.target.type,
    targetId: session.target.type === "workspace"
      ? String((session.target as { type: "workspace"; workspaceId: number }).workspaceId)
      : (session.target as { type: "vaultItem"; itemId: string }).itemId ?? "",
    messages: session.messages,
    label: session.label,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}