/**
 * AI Window API types — moved from shared/types.ts to break cycle:
 *   shared/types.ts ↔ shared/ai/windowTypes.ts
 *
 * Defines the IPC contract for the AI chat window (session-based).
 */

import type { AIMessage } from "./types";
import type { AISessionData } from "./windowTypes";

export interface AIWindowApi {
  sendMessage(messages: AIMessage[]): Promise<string>;
  startStream(messages: AIMessage[]): Promise<{ streamId: string }>;
  stopStream(streamId: string): Promise<{ stopped: boolean; reason?: string }>;
  onStreamChunk(callback: (chunk: { streamId: string; content?: string; done: boolean; fullContent?: string; error?: string }) => void): () => void;
  ask(userMessage: string, systemPrompt?: string): Promise<string>;
  createSession(targetType: "workspace" | "vaultItem", targetId: string, label?: string): Promise<AISessionData>;
  deleteSession(sessionId: string): Promise<boolean>;
  listSessions(targetType?: "workspace" | "vaultItem"): Promise<AISessionData[]>;
  getSession(sessionId: string): Promise<AISessionData | null>;
  getOrCreateSession(targetType: "workspace" | "vaultItem", targetId: string, label?: string): Promise<AISessionData>;
  clearSession(sessionId: string): Promise<void>;
  addMessage(sessionId: string, message: AIMessage): Promise<AISessionData>;
  getMessages(sessionId: string, limit?: number): Promise<AIMessage[]>;
  setMessages(sessionId: string, messages: AIMessage[]): Promise<AISessionData>;
  getProvider(): Promise<string>;
  updateSettings(apiKey: string, baseUrl?: string, model?: string): Promise<void>;
  getSettings(): Promise<{ apiKey: string; baseUrl: string; model: string }>;
}