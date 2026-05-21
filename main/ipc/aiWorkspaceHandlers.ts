/**
 * AI Workspace IPC Handlers — streaming, stop generation, attachment parsing
 * for the independent AI workspace window.
 *
 * These handlers are registered once at app startup alongside the main IPC.
 */

import { app, ipcMain } from "electron";
import type { AIMessage } from "../../shared/ai/types";
import type { ParsedAttachmentResult } from "../../shared/ai/windowTypes";
import { getActiveAiSettings } from "../aiProviderSettings";
import { getAIClient } from "../services/ai/aiClient";
import { parseFile } from "../services/fileParser";
import type { ParsedFileInfo } from "../services/fileParser";
import {
  openAiWorkspaceWindow,
  closeAiWorkspaceWindow,
  isAiWorkspaceWindowOpen,
} from "../windows/aiWorkspaceWindow";

// ── Abort controller registry ─────────────────────────────────────────────────

/** Map of stream session ID → AbortController for stop-generation support */
const streamControllers = new Map<string, AbortController>();

// ── Helpers ───────────────────────────────────────────────────────────────────

function generateStreamId(): string {
  return `stream_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function mapParsedTypeToCategory(
  type: string
): "text" | "data" | "pdf" | "docx" | "pptx" | "image" | "unsupported" {
  switch (type) {
    case "text":
      return "text";
    case "data":
      return "data";
    case "binary":
      return "image";
    case "pdf":
      return "pdf";
    case "docx":
      return "docx";
    case "pptx":
      return "pptx";
    default:
      return "unsupported";
  }
}

// ── Handler registration ──────────────────────────────────────────────────────

export function registerAiWorkspaceHandlers(): void {
  // ── Window management ───────────────────────────────────────────────────
  ipcMain.handle(
    "ai-workspace:open",
    (_event, workspaceId: number, label: string) => {
      openAiWorkspaceWindow(workspaceId, label);
    }
  );

  ipcMain.handle("ai-workspace:close", (_event, workspaceId: number) => {
    closeAiWorkspaceWindow(workspaceId);
  });

  ipcMain.handle(
    "ai-workspace:isOpen",
    (_event, workspaceId: number): boolean => {
      return isAiWorkspaceWindowOpen(workspaceId);
    }
  );

  // ── Streaming chat ──────────────────────────────────────────────────────
  // The renderer initiates a streaming session, gets back a stream ID,
  // and then receives chunks via push messages.
  //
  // Architecture:
  //   renderer                     main
  //      │  ai-workspace:startStream  │
  //      │ ──────────────────────────>│  (creates stream, pushes chunks)
  //      │  <chunk via event push>    │
  //      │  <chunk via event push>    │
  //      │  ai-workspace:stopStream   │
  //      │ ──────────────────────────>│  (aborts controller)
  //      │  <done event>              │

  ipcMain.handle(
    "ai-workspace:startStream",
    async (
      _event,
      messages: AIMessage[],
      workspaceContext?: string,
      model?: string
    ) => {
      const settings = await getActiveAiSettings(app.getPath("userData"));
      if (!settings.apiKey.trim()) {
        throw new Error("请先配置 API Key");
      }

      const streamId = generateStreamId();
      const controller = new AbortController();
      streamControllers.set(streamId, controller);

      // If workspace context is provided, prepend it as a system message
      const fullMessages: AIMessage[] = [...messages];
      if (workspaceContext) {
        // Insert system message at the beginning with context
        fullMessages.unshift({
          role: "system",
          content: workspaceContext,
        });
      }

      // Phase 2-D-3: Use the provided model, falling back to settings model
      const effectiveModel = model || settings.model;

      // Start streaming in background
      (async () => {
        try {
          const client = getAIClient();
          let fullContent = "";
          let finalUsage: { promptTokens?: number; completionTokens?: number; totalTokens?: number } | undefined;

          for await (const chunk of client.stream(fullMessages, {
            apiKey: settings.apiKey,
            baseUrl: settings.baseUrl,
            model: effectiveModel,
          })) {
            if (controller.signal.aborted) break;

            if (chunk.done) {
              // Send completed event via window channel with usage if available
              if (_event.sender && !_event.sender.isDestroyed()) {
                _event.sender.send("ai-workspace:stream-chunk", {
                  streamId,
                  done: true,
                  fullContent,
                  usage: finalUsage,
                });
              }
            } else {
              fullContent += chunk.content;
              if (_event.sender && !_event.sender.isDestroyed()) {
                _event.sender.send("ai-workspace:stream-chunk", {
                  streamId,
                  content: chunk.content,
                  done: false,
                });
              }
            }
          }
        } catch (error: unknown) {
          // Stream error
          if (_event.sender && !_event.sender.isDestroyed()) {
            const errMsg =
              error instanceof Error ? error.message : "流式响应失败";
            _event.sender.send("ai-workspace:stream-chunk", {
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

  // ── Stop generation ────────────────────────────────────────────────────
  ipcMain.handle(
    "ai-workspace:stopStream",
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

  // ── Send simple message (non-streaming fallback) ────────────────────────
  ipcMain.handle(
    "ai-workspace:sendMessage",
    async (
      _event,
      messages: AIMessage[],
      workspaceContext?: string
    ) => {
      const settings = await getActiveAiSettings(app.getPath("userData"));
      if (!settings.apiKey.trim()) {
        throw new Error("请先配置 API Key");
      }

      const fullMessages: AIMessage[] = [...messages];
      if (workspaceContext) {
        fullMessages.unshift({
          role: "system",
          content: workspaceContext,
        });
      }

      const client = getAIClient();
      const response = await client.send(fullMessages, {
        apiKey: settings.apiKey,
        baseUrl: settings.baseUrl,
        model: settings.model,
      });

      return response.content;
    }
  );

  // ── File attachment parsing ────────────────────────────────────────────
  ipcMain.handle(
    "ai-workspace:parseAttachment",
    async (_event, filePath: string): Promise<ParsedAttachmentResult> => {
      try {
        const result: ParsedFileInfo = await parseFile(filePath);

        if (result.success) {
          const category = mapParsedTypeToCategory(result.type);
          return {
            name: result.name,
            path: result.filePath,
            type: result.type,
            category,
            mimeType: result.mimeType,
            sizeBytes: result.sizeBytes,
            parsedText: result.content,
            previewText: result.previewText ?? result.content?.slice(0, 200),
            base64Data: result.base64Data,
            status: "ready",
          };
        }

        // Failed or unsupported
        const category = mapParsedTypeToCategory(result.type);
        return {
          name: result.name,
          path: result.filePath,
          type: result.type,
          category,
          mimeType: result.mimeType,
          sizeBytes: result.sizeBytes,
          parsedText: undefined,
          previewText: undefined,
          base64Data: undefined,
          status: category === "unsupported" ? "unsupported" : "failed",
          error: result.error ?? "无法读取此文件内容",
        };
      } catch (err) {
        const name = filePath.replace(/\\/g, "/").split("/").pop() ?? "未知文件";
        return {
          name,
          path: filePath,
          type: "unsupported",
          category: "unsupported",
          mimeType: undefined,
          sizeBytes: undefined,
          parsedText: undefined,
          previewText: undefined,
          base64Data: undefined,
          status: "failed",
          error: err instanceof Error ? err.message : "读取文件失败",
        };
      }
    }
  );

  // ── Build workspace context ────────────────────────────────────────────
  ipcMain.handle(
    "ai-workspace:buildContext",
    async (_event, workspaceId: number) => {
      return { workspaceId };
    }
  );

  // ── Pick files for attachment ──────────────────────────────────────────
  ipcMain.handle("ai-workspace:pickFiles", async () => {
    const { dialog } = await import("electron");
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "选择附加文件",
      properties: ["openFile", "multiSelections"],
    });
    return canceled ? [] : filePaths;
  });
}