/**
 * Tests for IPC handler registration — verifies no duplicate registrations.
 *
 * Uses mocked ipcMain to detect duplicate channel registrations.
 * Electron modules must be mocked for vitest compatibility.
 */

import { describe, it, expect, vi, afterEach } from "vitest";

// ── Electron mock (MUST be before any IPC module imports) ────────────────

type IpcHandler = (...args: unknown[]) => unknown;

interface Registration {
  channel: string;
  handler: IpcHandler;
}

const registrations: Registration[] = [];

vi.mock("electron", () => ({
  app: {
    getPath: vi.fn((name: string) => {
      if (name === "downloads") return "C:/Users/Test/Downloads";
      return "C:/Users/Test";
    }),
  },
  ipcMain: {
    handle: vi.fn((channel: string, handler: IpcHandler) => {
      registrations.push({ channel, handler });
    }),
  },
}));

// ── Static imports of IPC modules (use after mock is set up) ──────────────

import { registerAiHandlers } from "../main/ipc/aiHandlers";
import { registerVaultHandlers } from "../main/ipc/vaultHandlers";
import { registerAiWorkspaceHandlers } from "../main/ipc/aiWorkspaceHandlers";
import { registerAiConversationHandlers } from "../main/ipc/aiConversationHandlers";
import { registerWorkspaceIpc } from "../main/ipc";

// ── Helper ─────────────────────────────────────────────────────────────────

function getRegistrations(): Registration[] {
  return [...registrations];
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe("IPC handler registration", () => {
  afterEach(() => {
    registrations.length = 0;
  });

  it("aiHandlers registers AI IPC channels without duplicates", () => {
    (registerAiHandlers as (...args: unknown[]) => void)({});
    const channels = getRegistrations();
    expect(channels.length).toBeGreaterThan(0);

    const channelNames = channels.map((r) => r.channel);
    const uniqueNames = new Set(channelNames);
    expect(channelNames.length).toBe(uniqueNames.size);
  });

  it("vaultHandlers registers vault IPC channels without duplicates", () => {
    const mockRepo = {
      list: async () => [],
      create: async (item: unknown) => item,
      update: async (id: string, data: unknown) => ({ id, ...(data as object) }),
      delete: async (_id: string) => {},
      search: async () => [],
      listTags: async () => [],
    };
    (registerVaultHandlers as (...args: unknown[]) => void)(mockRepo);
    const channels = getRegistrations();
    expect(channels.length).toBeGreaterThan(0);

    const channelNames = channels.map((r) => r.channel);
    const uniqueNames = new Set(channelNames);
    expect(channelNames.length).toBe(uniqueNames.size);
  });

  it("aiWorkspaceHandlers registers workspace AI IPC channels without duplicates", () => {
    (registerAiWorkspaceHandlers as (...args: unknown[]) => void)({});
    const channels = getRegistrations();
    expect(channels.length).toBeGreaterThan(0);

    const channelNames = channels.map((r) => r.channel);
    const uniqueNames = new Set(channelNames);
    expect(channelNames.length).toBe(uniqueNames.size);
  });

  it("aiConversationHandlers registers conversation IPC channels without duplicates", () => {
    (registerAiConversationHandlers as (...args: unknown[]) => void)({});
    const channels = getRegistrations();
    expect(channels.length).toBeGreaterThan(0);

    const channelNames = channels.map((r) => r.channel);
    const uniqueNames = new Set(channelNames);
    expect(channelNames.length).toBe(uniqueNames.size);
  });

  it("registerWorkspaceIpc registers workspace CRUD channels (should not error)", () => {
    registrations.length = 0;
    const mockRepo = {} as Record<string, unknown>;
    const mockVaultRepo = {} as Record<string, unknown>;
    expect(() => registerWorkspaceIpc(mockRepo as any, mockVaultRepo as any)).not.toThrow();
    const channels = getRegistrations();
    expect(channels.length).toBeGreaterThan(0);
  });
});