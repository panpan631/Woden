/**
 * Conversation Exporter
 *
 * Phase 2-D-4: Conversation Export
 *
 * Orchestrates exporting a conversation to a local file.
 * Uses AIConversationRepository to fetch data and conversationFormatter for formatting.
 */

import { writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { AIConversationRepository } from "../../database/aiConversationRepository";
import {
  formatAsMarkdown,
  formatAsPlainText,
  formatAsJson,
} from "../../shared/ai/conversationFormatter";
import type { ExportFormat } from "../../shared/ai/conversationFormatter";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ExportResult {
  success: boolean;
  filePath?: string;
  error?: string;
}

// ── Exporter ──────────────────────────────────────────────────────────────────

export class ConversationExporter {
  private repository: AIConversationRepository;

  constructor(repository: AIConversationRepository) {
    this.repository = repository;
  }

  /**
   * Export a conversation to a file.
   *
   * @param conversationId - The ID of the conversation to export.
   * @param format - The export format: 'md', 'txt', or 'json'.
   * @param filePath - The full path where the file should be written.
   * @returns ExportResult with success status, file path, and optional error.
   */
  async exportConversation(
    conversationId: string,
    format: ExportFormat,
    filePath: string
  ): Promise<ExportResult> {
    try {
      // Fetch conversation and messages
      const conversation = await this.repository.getConversation(conversationId);
      if (!conversation) {
        return {
          success: false,
          error: "对话未找到",
        };
      }

      const messages = await this.repository.listMessages(conversationId);

      // Format content based on format
      let content: string;
      switch (format) {
        case "md":
          content = formatAsMarkdown(conversation, messages);
          break;
        case "txt":
          content = formatAsPlainText(conversation, messages);
          break;
        case "json":
          content = formatAsJson(conversation, messages);
          break;
        default:
          return {
            success: false,
            error: `不支持的导出格式: ${format}`,
          };
      }

      // Ensure directory exists
      const dir = path.dirname(filePath);
      if (!existsSync(dir)) {
        await mkdir(dir, { recursive: true });
      }

      // Write file
      await writeFile(filePath, content, "utf-8");

      return {
        success: true,
        filePath,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "导出对话时发生未知错误";
      return {
        success: false,
        error: message,
      };
    }
  }
}
