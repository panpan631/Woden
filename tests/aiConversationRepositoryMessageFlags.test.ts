/**
 * Tests for Message Bookmark / Pin (Phase AI-Chat-Enhanced Sprint 3)
 *
 * Covers:
 * - bookmarkMessage sets isBookmarked to true
 * - unbookmarkMessage sets isBookmarked to false
 * - pinMessage sets isPinned to true
 * - unpinMessage sets isPinned to false
 * - getBookmarkedMessages returns only bookmarked messages
 * - getPinnedMessages returns only pinned messages
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  bookmarkMessage,
  unbookmarkMessage,
  pinMessage,
  unpinMessage,
  getBookmarkedMessages,
  getPinnedMessages,
} from "../database/aiConversationRepositoryMessageFlags";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeMessageRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "msg-1",
    conversationId: "conv-1",
    role: "user",
    content: "Hello world",
    createdAt: "2025-01-01T00:00:00.000Z",
    promptTokens: null,
    completionTokens: null,
    totalTokens: null,
    estimatedCostUsd: null,
    isBookmarked: 0,
    isPinned: 0,
    ...overrides,
  };
}

function makeMockStepFn(rows: Record<string, unknown>[]) {
  let stepCount = 0;
  return {
    bind: vi.fn(),
    step: vi.fn(() => {
      if (stepCount < rows.length) {
        stepCount++;
        return true;
      }
      return false;
    }),
    getAsObject: vi.fn(() => {
      const idx = stepCount - 1;
      return idx >= 0 && idx < rows.length ? rows[idx] : {};
    }),
    free: vi.fn(),
    setRows(r: Record<string, unknown>[]) {
      rows.length = 0;
      rows.push(...r);
      stepCount = 0;
    },
  };
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("Message Flags - bookmarkMessage", () => {
  it("sets isBookmarked to true via UPDATE", () => {
    const run = vi.fn();
    const persist = vi.fn().mockResolvedValue(undefined);
    const db = { run } as any;

    bookmarkMessage(db, persist, "msg-abc");

    expect(run).toHaveBeenCalledWith(
      "UPDATE ai_conversation_messages SET isBookmarked = 1 WHERE id = ?",
      ["msg-abc"]
    );
    expect(persist).toHaveBeenCalled();
  });
});

describe("Message Flags - unbookmarkMessage", () => {
  it("sets isBookmarked to false via UPDATE", () => {
    const run = vi.fn();
    const persist = vi.fn().mockResolvedValue(undefined);
    const db = { run } as any;

    unbookmarkMessage(db, persist, "msg-xyz");

    expect(run).toHaveBeenCalledWith(
      "UPDATE ai_conversation_messages SET isBookmarked = 0 WHERE id = ?",
      ["msg-xyz"]
    );
    expect(persist).toHaveBeenCalled();
  });
});

describe("Message Flags - pinMessage", () => {
  it("sets isPinned to true via UPDATE", () => {
    const run = vi.fn();
    const persist = vi.fn().mockResolvedValue(undefined);
    const db = { run } as any;

    pinMessage(db, persist, "msg-pin");

    expect(run).toHaveBeenCalledWith(
      "UPDATE ai_conversation_messages SET isPinned = 1 WHERE id = ?",
      ["msg-pin"]
    );
    expect(persist).toHaveBeenCalled();
  });
});

describe("Message Flags - unpinMessage", () => {
  it("sets isPinned to false via UPDATE", () => {
    const run = vi.fn();
    const persist = vi.fn().mockResolvedValue(undefined);
    const db = { run } as any;

    unpinMessage(db, persist, "msg-unpin");

    expect(run).toHaveBeenCalledWith(
      "UPDATE ai_conversation_messages SET isPinned = 0 WHERE id = ?",
      ["msg-unpin"]
    );
    expect(persist).toHaveBeenCalled();
  });
});

describe("Message Flags - getBookmarkedMessages", () => {
  it("returns only bookmarked messages", () => {
    const bookmarkedRow = makeMessageRow({ id: "bm-1", content: "Bookmarked 1", isBookmarked: 1 });
    const normalRow = makeMessageRow({ id: "m-2", content: "Normal", isBookmarked: 0 });

    const stmt = makeMockStepFn([bookmarkedRow]);
    // prepare needs to filter — on first call we bind, then step returns only bookmarked
    const db = {
      prepare: vi.fn(() => ({
        bind: stmt.bind,
        step: stmt.step,
        getAsObject: stmt.getAsObject,
        free: stmt.free,
      })),
    } as any;

    const result = getBookmarkedMessages(db, "conv-1");

    expect(db.prepare).toHaveBeenCalledWith(
      expect.stringContaining("WHERE conversationId = ? AND isBookmarked = 1")
    );
    expect(stmt.bind).toHaveBeenCalledWith(["conv-1"]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("bm-1");
    expect(result[0].isBookmarked).toBe(true);
  });

  it("returns empty array when no messages are bookmarked", () => {
    const stmt = makeMockStepFn([]);
    const db = {
      prepare: vi.fn(() => ({
        bind: stmt.bind,
        step: stmt.step,
        getAsObject: stmt.getAsObject,
        free: stmt.free,
      })),
    } as any;

    const result = getBookmarkedMessages(db, "conv-empty");

    expect(result).toEqual([]);
  });
});

describe("Message Flags - getPinnedMessages", () => {
  it("returns only pinned messages", () => {
    const pinnedRow = makeMessageRow({ id: "pin-1", content: "Pinned 1", isPinned: 1 });
    const normalRow = makeMessageRow({ id: "m-2", content: "Normal", isPinned: 0 });

    const stmt = makeMockStepFn([pinnedRow]);
    const db = {
      prepare: vi.fn(() => ({
        bind: stmt.bind,
        step: stmt.step,
        getAsObject: stmt.getAsObject,
        free: stmt.free,
      })),
    } as any;

    const result = getPinnedMessages(db, "conv-1");

    expect(db.prepare).toHaveBeenCalledWith(
      expect.stringContaining("WHERE conversationId = ? AND isPinned = 1")
    );
    expect(stmt.bind).toHaveBeenCalledWith(["conv-1"]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("pin-1");
    expect(result[0].isPinned).toBe(true);
  });

  it("returns empty array when no messages are pinned", () => {
    const stmt = makeMockStepFn([]);
    const db = {
      prepare: vi.fn(() => ({
        bind: stmt.bind,
        step: stmt.step,
        getAsObject: stmt.getAsObject,
        free: stmt.free,
      })),
    } as any;

    const result = getPinnedMessages(db, "conv-empty");

    expect(result).toEqual([]);
  });
});

describe("Message Flags - combined scenarios", () => {
  it("a message can be both bookmarked and pinned", () => {
    const dualRow = makeMessageRow({
      id: "dual-1",
      content: "Both flags",
      isBookmarked: 1,
      isPinned: 1,
    });

    // getBookmarkedMessages with dual row
    const bmStmt = makeMockStepFn([dualRow]);
    const db1 = {
      prepare: vi.fn(() => ({
        bind: bmStmt.bind,
        step: bmStmt.step,
        getAsObject: bmStmt.getAsObject,
        free: bmStmt.free,
      })),
    } as any;
    const bookmarked = getBookmarkedMessages(db1, "conv-1");
    expect(bookmarked).toHaveLength(1);
    expect(bookmarked[0].isBookmarked).toBe(true);
    expect(bookmarked[0].isPinned).toBe(true);

    // getPinnedMessages with dual row
    const pinStmt = makeMockStepFn([dualRow]);
    const db2 = {
      prepare: vi.fn(() => ({
        bind: pinStmt.bind,
        step: pinStmt.step,
        getAsObject: pinStmt.getAsObject,
        free: pinStmt.free,
      })),
    } as any;
    const pinned = getPinnedMessages(db2, "conv-1");
    expect(pinned).toHaveLength(1);
    expect(pinned[0].isBookmarked).toBe(true);
    expect(pinned[0].isPinned).toBe(true);
  });
});