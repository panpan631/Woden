/**
 * AI Conversation Context Manager.
 *
 * Manages persistent chat sessions tied to:
 * - A workspace ID (global workspace chat)
 * - A knowledge vault item ID (item-specific chat)
 *
 * Sessions are held in-memory with optional persistence via IPC.
 * The manager provides clean APIs for CRUD on messages and supports
 * session lifecycle (create, delete, list, clear).
 */

import type { AIMessage } from "../../../shared/ai/types";

// ── Session key ──────────────────────────────────────────────────────────────

export type SessionTarget =
  | { type: "workspace"; workspaceId: number }
  | { type: "vaultItem"; itemId: string };

function sessionKey(target: SessionTarget): string {
  if (target.type === "workspace") return `ws:${target.workspaceId}`;
  return `vi:${target.itemId}`;
}

// ── Session data ─────────────────────────────────────────────────────────────

export interface AISession {
  readonly id: string;
  readonly target: SessionTarget;
  messages: AIMessage[];
  createdAt: number; // Unix ms
  updatedAt: number; // Unix ms
  /** Optional label (auto-generated or user-set) */
  label?: string;
}

// ── Context manager ──────────────────────────────────────────────────────────

export class AIContextManager {
  private sessions = new Map<string, AISession>();
  private maxMessagesPerSession = 200; // soft cap; older messages trimmed

  // ── Session CRUD ──────────────────────────────────────────────────────────

  /** Create a new session for a given target. */
  createSession(target: SessionTarget, label?: string): AISession {
    const id = sessionKey(target);
    const now = Date.now();
    const session: AISession = {
      id,
      target,
      messages: [],
      createdAt: now,
      updatedAt: now,
      label,
    };
    this.sessions.set(id, session);
    return session;
  }

  /** Get a session by its key; returns null if not found. */
  getSession(target: SessionTarget): AISession | null {
    return this.sessions.get(sessionKey(target)) ?? null;
  }

  /** Get or create a session for the given target. */
  getOrCreateSession(target: SessionTarget, label?: string): AISession {
    const existing = this.getSession(target);
    if (existing) return existing;
    return this.createSession(target, label);
  }

  /** Delete a session and its messages. */
  deleteSession(target: SessionTarget): boolean {
    return this.sessions.delete(sessionKey(target));
  }

  /** List all active sessions (optionally filtered by type). */
  listSessions(type?: "workspace" | "vaultItem"): AISession[] {
    const all = [...this.sessions.values()];
    if (type) {
      return all.filter((s) => s.target.type === type);
    }
    return all;
  }

  /** Clear all sessions (e.g. on app quit). */
  clearAllSessions(): void {
    this.sessions.clear();
  }

  // ── Message operations ──────────────────────────────────────────────────

  /**
   * Add a message to a session. Creates the session if it doesn't exist.
   * Trims old messages when exceeding maxMessagesPerSession.
   */
  addMessage(target: SessionTarget, message: AIMessage): AISession {
    const session = this.getOrCreateSession(target);
    session.messages.push({ ...message });
    session.updatedAt = Date.now();

    // Trim oldest messages (keep the first system message if present)
    if (session.messages.length > this.maxMessagesPerSession) {
      const systemIdx = session.messages.findIndex((m) => m.role === "system");
      const surplus = session.messages.length - this.maxMessagesPerSession;
      if (surplus > 0) {
        // Keep the system message at index 0, trim after
        const keepSystem = systemIdx === 0 && surplus > 0;
        const trimStart = keepSystem ? 1 : 0;
        const keepCount = this.maxMessagesPerSession - (keepSystem ? 1 : 0);
        const trimmed = keepSystem
          ? [session.messages[0], ...session.messages.slice(1 + surplus)]
          : session.messages.slice(surplus);
        session.messages = trimmed.slice(0, this.maxMessagesPerSession);
      }
    }

    return session;
  }

  /**
   * Append a partial chunk to the last assistant message.
   * Used during streaming to build the full response message.
   */
  appendToLastMessage(target: SessionTarget, chunk: string): void {
    const session = this.sessions.get(sessionKey(target));
    if (!session || session.messages.length === 0) return;

    const lastMsg = session.messages[session.messages.length - 1];
    if (lastMsg.role === "assistant") {
      lastMsg.content += chunk;
      session.updatedAt = Date.now();
    }
  }

  /**
   * Pop the last message if it's empty (e.g. streaming started but produced no output).
   */
  cleanLastMessage(target: SessionTarget): void {
    const session = this.sessions.get(sessionKey(target));
    if (!session || session.messages.length === 0) return;
    const lastMsg = session.messages[session.messages.length - 1];
    if (lastMsg.role === "assistant" && !lastMsg.content.trim()) {
      session.messages.pop();
    }
  }

  /**
   * Get a copy of the messages for a session, optionally limited to the last N.
   */
  getMessages(target: SessionTarget, limit?: number): AIMessage[] {
    const session = this.sessions.get(sessionKey(target));
    if (!session) return [];

    const msgs = session.messages;
    if (limit && limit < msgs.length) {
      // Always include the first system message if present
      const systemIdx = msgs.findIndex((m) => m.role === "system");
      if (systemIdx === 0) {
        return [msgs[0], ...msgs.slice(msgs.length - limit + 1)];
      }
      return msgs.slice(msgs.length - limit);
    }
    return [...msgs];
  }

  /** Replace all messages in a session (e.g. restore from persistence). */
  setMessages(target: SessionTarget, messages: AIMessage[]): AISession {
    const session = this.getOrCreateSession(target);
    session.messages = messages.map((m) => ({ ...m }));
    session.updatedAt = Date.now();
    return session;
  }

  /** Clear all messages in a session but keep the session itself. */
  clearMessages(target: SessionTarget): void {
    const session = this.sessions.get(sessionKey(target));
    if (session) {
      session.messages = [];
      session.updatedAt = Date.now();
    }
  }

  // ── Configuration ────────────────────────────────────────────────────────

  /** Set the maximum number of messages kept per session. */
  setMaxMessagesPerSession(max: number): void {
    this.maxMessagesPerSession = max;
  }
}

// ── Singleton ─────────────────────────────────────────────────────────────────

let _contextInstance: AIContextManager | null = null;

export function getAIContextManager(): AIContextManager {
  if (!_contextInstance) {
    _contextInstance = new AIContextManager();
  }
  return _contextInstance;
}

export function resetAIContextManager(): void {
  _contextInstance = null;
}
