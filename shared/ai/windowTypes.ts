/**
 * AI Workspace Window Types
 *
 * Phase 2-D: Independent AI Workspace Window
 * These types define the IPC contract for the AI workspace window,
 * shared between the renderer and main process.
 *
 * Rules:
 * - Pure types only; no Node.js, Electron, or React imports
 * - Re-exported by shared/types.ts for the preload bridge
 */

import type { AIMessage, AIResponse } from "./types";
import type { FileReadResult } from "../../shared/types";

// ── AI Session Data (used by AI Window API) ──────────────────────────────
// TODO: define richer fields once session persistence is finalized
export type AISessionData = Record<string, any>;

// ── Stream Event ──────────────────────────────────────────────────────────────
export interface AIWorkspaceStreamChunk {
  streamId: string;
  content?: string;
  done: boolean;
  fullContent?: string;
  /** Phase 2-D-2: token usage reported when stream completes */
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  error?: string;
}

// ── Parsed File Attachment Result (Phase AI-Chat-Enhanced Sprint 1) ──────────

export interface ParsedAttachmentResult {
  name: string;
  path: string;
  type: "text" | "data" | "binary" | "unsupported";
  category: "text" | "data" | "pdf" | "docx" | "pptx" | "image" | "unsupported";
  mimeType?: string;
  sizeBytes?: number;
  parsedText?: string;
  previewText?: string;
  base64Data?: string;
  status: "ready" | "failed" | "unsupported";
  error?: string;
}

// ── AI Workspace Window API ───────────────────────────────────────────────────
export interface AiWorkspaceApi {
  open: (workspaceId: number, label: string) => Promise<void>;
  close: (workspaceId: number) => Promise<boolean>;
  isOpen: (workspaceId: number) => Promise<boolean>;
  startStream: (messages: AIMessage[], workspaceContext?: string, model?: string) => Promise<{ streamId: string }>;
  stopStream: (streamId: string) => Promise<{ stopped: boolean; reason?: string }>;
  pickFiles: () => Promise<string[]>;
  parseAttachment: (filePath: string) => Promise<ParsedAttachmentResult>;
  buildContext: (workspaceId: number) => Promise<unknown>;
  getLastActiveConversation?: () => Promise<string | null>;
  getConversation?: (id: string) => Promise<any>;
  saveConversation?: (data: any) => Promise<void>;
  onStreamChunk: (callback: (chunk: AIWorkspaceStreamChunk) => void) => () => void;
}