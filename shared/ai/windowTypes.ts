/**
 * AI Workspace Window types — shared between main and renderer
 *
 * Defines the IPC contract for the independent AI workspace window.
 */

import type { AIMessage } from "./types";
import type { FileReadResult } from "../types";

// ── AI Session types ──────────────────────────────────────────────────────────

export interface AISessionData {
  id: string;
  targetType: "workspace" | "vaultItem";
  targetId: string;
  label?: string;
  messages: AIMessage[];
  createdAt: string;
  updatedAt: string;
}

// ── Stream chunk pushed from main to renderer ─────────────────────────────────

export interface AIWorkspaceStreamChunk {
  streamId: string;
  content?: string;
  error?: string;
  done: boolean;
  fullContent?: string;
  /** Phase 2-D-2: Token usage from the AI response */
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

// ── Attachment metadata ───────────────────────────────────────────────────────

export interface ChatAttachment {
  id: string;
  name: string;
  path: string;
  content?: string;
  type?: string;
}

// ── AI Workspace renderer API (exposed via preload) ───────────────────────────

export interface AIWorkspaceApi {
  /** Open an independent AI workspace window */
  open(workspaceId: number, workspaceLabel: string): Promise<void>;
  /** Close the AI workspace window for a given workspace */
  close(workspaceId: number): Promise<void>;
  /** Check if a window is open */
  isOpen(workspaceId: number): Promise<boolean>;
  /** Start a streaming chat session; returns streamId */
  startStream(messages: AIMessage[], workspaceContext?: string, model?: string): Promise<{ streamId: string }>;
  /** Stop a running stream */
  stopStream(streamId: string): Promise<{ stopped: boolean; reason?: string }>;
  /** Send a simple (non-streaming) message */
  sendMessage(messages: AIMessage[], workspaceContext?: string): Promise<string>;
  /** Parse a file attachment */
  parseAttachment(filePath: string): Promise<FileReadResult>;
  /** Build workspace context for a given workspace */
  buildContext(workspaceId: number): Promise<{ workspaceId: number }>;
  /** Open file picker dialog for attachments */
  pickFiles(): Promise<string[]>;
  /** Listen for stream chunks pushed from main */
  onStreamChunk(callback: (chunk: AIWorkspaceStreamChunk) => void): () => void;
}

// ── Workspace API (moved from shared/types.ts to break cycle with windowTypes) ─

export interface AiWorkspaceApi {
  open(workspaceId: number, label: string): Promise<void>;
  close(workspaceId: number): Promise<void>;
  isOpen(workspaceId: number): Promise<boolean>;
  startStream(messages: AIMessage[], workspaceContext?: string, model?: string): Promise<{ streamId: string }>;
  stopStream(streamId: string): Promise<{ stopped: boolean; reason?: string }>;
  pickFiles(): Promise<string[]>;
  parseAttachment(filePath: string): Promise<FileReadResult>;
  buildContext(workspaceId: number): Promise<{ workspaceId: number }>;
  onStreamChunk(callback: (chunk: AIWorkspaceStreamChunk) => void): () => void;
}