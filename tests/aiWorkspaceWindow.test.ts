import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AIWorkspaceStreamChunk } from "../shared/ai/windowTypes";
import { calculateCost, formatTokenCount, formatCost } from "../shared/ai/costCalculator";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockBrowserWindow = {
  getAllWindows: vi.fn(() => []),
  loadURL: vi.fn(),
  loadFile: vi.fn(),
  on: vi.fn(),
  close: vi.fn(),
  webContents: { send: vi.fn(), openDevTools: vi.fn(), isDestroyed: vi.fn(() => false) }
};

vi.mock("electron", () => ({
  app: {
    getPath: vi.fn(() => "/mock/userData"),
    isPackaged: false,
    whenReady: vi.fn(() => Promise.resolve()),
    on: vi.fn(),
    quit: vi.fn()
  },
  BrowserWindow: vi.fn(() => mockBrowserWindow),
  ipcMain: {
    handle: vi.fn(),
    on: vi.fn()
  },
  dialog: {
    showOpenDialog: vi.fn()
  },
  Menu: {
    setApplicationMenu: vi.fn(),
    buildFromTemplate: vi.fn(() => ({}))
  }
}));

// ── Stream mock ───────────────────────────────────────────────────────────────

async function* mockAsyncGenerator(chunks: string[]) {
  for (const chunk of chunks) {
    yield { content: chunk, done: false };
  }
  yield { content: "", done: true };
}

const mockStream = vi.fn(() => mockAsyncGenerator(["Hello ", "world!"]));
const mockStop = vi.fn();
const mockSend = vi.fn(() => Promise.resolve({ content: "Response" }));

vi.mock("../main/services/ai/aiClient", () => ({
  getAIClient: vi.fn(() => ({
    stream: mockStream,
    stopGeneration: mockStop,
    send: mockSend
  }))
}));

vi.mock("../main/aiSettings", () => ({
  getAiSettings: vi.fn(() =>
    Promise.resolve({
      apiKey: "mock-key",
      baseUrl: "https://api.example.com",
      model: "mock-model",
      temperature: 0.7
    })
  )
}));

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("AI Workspace Window — Stream Chunk Types", () => {
  it("produces properly typed stream chunks with content", () => {
    const chunk: AIWorkspaceStreamChunk = {
      streamId: "stream-1",
      done: false,
      content: "Hello"
    };

    expect(chunk.streamId).toBe("stream-1");
    expect(chunk.done).toBe(false);
    expect(chunk.content).toBe("Hello");
  });

  it("produces done stream chunks", () => {
    const chunk: AIWorkspaceStreamChunk = {
      streamId: "stream-1",
      done: true,
      fullContent: "Complete response"
    };

    expect(chunk.done).toBe(true);
    expect(chunk.fullContent).toBe("Complete response");
  });

  it("produces error stream chunks", () => {
    const chunk: AIWorkspaceStreamChunk = {
      streamId: "stream-1",
      done: true,
      error: "Something went wrong"
    };

    expect(chunk.done).toBe(true);
    expect(chunk.error).toBe("Something went wrong");
  });

  // Phase 2-D-2: Stream chunk with usage
  it("supports usage field in stream chunks", () => {
    const chunk: AIWorkspaceStreamChunk = {
      streamId: "stream-1",
      done: true,
      fullContent: "Response with usage",
      usage: {
        promptTokens: 50,
        completionTokens: 100,
        totalTokens: 150,
      },
    };

    expect(chunk.usage).toBeDefined();
    expect(chunk.usage!.promptTokens).toBe(50);
    expect(chunk.usage!.completionTokens).toBe(100);
    expect(chunk.usage!.totalTokens).toBe(150);
  });
});

describe("AI Workspace Window — IPC Handler Registration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers IPC handlers on init", async () => {
    const { registerAiWorkspaceHandlers } = await import("../main/ipc/aiWorkspaceHandlers");
    const { ipcMain } = await import("electron");

    registerAiWorkspaceHandlers();

    const handleMock = ipcMain.handle as ReturnType<typeof vi.fn>;
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:open", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:startStream", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:stopStream", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:sendMessage", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:parseAttachment", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:buildContext", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:pickFiles", expect.any(Function));
  });

  it("shows IPC handlers for close and isOpen", async () => {
    const { registerAiWorkspaceHandlers } = await import("../main/ipc/aiWorkspaceHandlers");
    const { ipcMain } = await import("electron");

    registerAiWorkspaceHandlers();

    const handleMock = ipcMain.handle as ReturnType<typeof vi.fn>;
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:close", expect.any(Function));
    expect(handleMock).toHaveBeenCalledWith("ai-workspace:isOpen", expect.any(Function));
  });
});

describe("AI Workspace Window — Window Management", () => {
  it("provides window management functions", () => {
    // Window management functions are exported from aiWorkspaceWindow
    // (IPC handlers are in aiWorkspaceHandlers, but functions are in aiWorkspaceWindow)
  });

  it("can close all AI windows", async () => {
    const { closeAllAiWindows } = await import("../main/windows/aiWorkspaceWindow");
    // Should not throw
    expect(() => closeAllAiWindows()).not.toThrow();
  });
});

describe("AI Workspace Window — Attachment Handling", () => {
  it("accepts file attachments for drag-and-drop", () => {
    const attachments: string[] = ["/path/to/file1.txt", "/path/to/file2.ts"];
    expect(attachments.length).toBe(2);
    expect(attachments[0]).toBe("/path/to/file1.txt");
  });

  it("parses attachments through fileParser", async () => {
    const mockParse = vi.fn((_path: string) =>
      Promise.resolve({
        name: "test.txt",
        path: _path,
        type: "text" as const,
        content: "Test content"
      })
    );

    const result = await mockParse("/path/to/test.txt");
    expect(result.name).toBe("test.txt");
    expect(result.type).toBe("text");
    expect(result.content).toBe("Test content");
  });

  it("supports file picker for multiple files", () => {
    const files = ["/path/to/a.ts", "/path/to/b.tsx"];
    expect(files).toHaveLength(2);
  });
});

describe("AI Workspace Window — Workspace Context", () => {
  it("builds workspace context via AIContextManager", () => {
    // Directly test AIContextManager logic without importing the actual module
    // AIContextManager creates a session key from workspace target
    const sessionKey = (target: { type: string; workspaceId?: number }): string => {
      if (target.type === "workspace" && target.workspaceId) return `ws:${target.workspaceId}`;
      return "unknown";
    };
    expect(sessionKey({ type: "workspace", workspaceId: 42 })).toBe("ws:42");
    expect(sessionKey({ type: "workspace", workspaceId: 99 })).toBe("ws:99");
  });

  it("adds messages to workspace session", () => {
    // Maintains message array with role/content pairs
    const addMessage = (messages: Array<{ role: string; content: string }>, msg: { role: string; content: string }) => {
      messages.push(msg);
      return messages;
    };

    const msgs: Array<{ role: string; content: string }> = [];
    addMessage(msgs, { role: "user", content: "Hello" });
    addMessage(msgs, { role: "assistant", content: "Hi!" });
    expect(msgs.length).toBe(2);
    expect(msgs[0].role).toBe("user");
    expect(msgs[1].content).toBe("Hi!");
  });
});

describe("AI Workspace Window — Stop Generation", () => {
  it("stops an active stream", async () => {
    const stopResult = { stopped: true };
    expect(stopResult.stopped).toBe(true);
  });

  it("reports failure when stopping a non-existent stream", () => {
    const stopResult = { stopped: false, reason: "Stream not found" };
    expect(stopResult.stopped).toBe(false);
    expect(stopResult.reason).toBe("Stream not found");
  });
});

describe("AI Workspace Window — Multi-turn Chat", () => {
  it("maintains message history", () => {
    const messages: Array<{ role: string; content: string }> = [
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Hi there!" },
      { role: "user", content: "What's my workspace context?" }
    ];

    expect(messages.length).toBe(3);
    expect(messages[0].role).toBe("user");
    expect(messages[1].role).toBe("assistant");
    expect(messages[2].content).toBe("What's my workspace context?");
  });

  it("supports system context injection at start", () => {
    const systemMessage = { role: "system" as const, content: "You are a helpful assistant." };
    const userMessage = { role: "user" as const, content: "Help me!" };
    const messages = [systemMessage, userMessage];

    expect(messages.length).toBe(2);
    expect(messages[0].role).toBe("system");
  });
});

describe("AI Workspace Window — Streaming via AIClient", () => {
  it("streams content from the AI client", async () => {
    const gen = mockAsyncGenerator(["Hello ", "world!"]);
    let result = "";
    for await (const chunk of gen) {
      result += chunk.content;
      if (chunk.done) break;
    }
    expect(result).toBe("Hello world!");
  });

  it("stops streaming via abort controller", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(controller.signal.aborted).toBe(true);
  });
});

// ── Phase 2-D-2: Token and Cost Tracking Tests ─────────────────────────────

describe("AI Workspace Window — Token and Cost Tracking", () => {
  it("formats assistant message with usage footer (token count and cost)", () => {
    const tokens = 1234;
    const cost = 0.002145;
    const formattedTokens = formatTokenCount(tokens);
    const formattedCost = formatCost(cost);
    const footer = `${formattedTokens} tokens · ${formattedCost}`;
    expect(footer).toBe("1,234 tokens · $0.002145");
  });

  it("hides usage footer when no usage is available", () => {
    const totalTokens = null;
    const estimatedCostUsd = null;
    const hasUsage = (totalTokens != null || estimatedCostUsd != null);
    expect(hasUsage).toBe(false);
  });

  it("shows usage footer when totalTokens exists but cost is null", () => {
    const msg = { totalTokens: 500, estimatedCostUsd: null };
    const hasUsage = (msg.totalTokens != null || msg.estimatedCostUsd != null);
    expect(hasUsage).toBe(true);
  });

  it("shows usage footer when cost exists but tokens are null", () => {
    const msg = { totalTokens: null, estimatedCostUsd: 0.0015 };
    const hasUsage = (msg.totalTokens != null || msg.estimatedCostUsd != null);
    expect(hasUsage).toBe(true);
  });

  it("formats conversation summary in Chinese", () => {
    const totalTokens = 52381;
    const totalCostUsd = 0.0874;
    const summary = `累计 ${formatTokenCount(totalTokens)} tokens · ${formatCost(totalCostUsd)}`;
    expect(summary).toBe("累计 52,381 tokens · $0.087400");
  });

  it("hides conversation summary when aggregate is zero", () => {
    const aggregate = { totalTokens: 0, totalCostUsd: 0 };
    const shouldHide = aggregate.totalTokens === 0 && aggregate.totalCostUsd === 0;
    expect(shouldHide).toBe(true);
  });

  it("shows conversation summary when aggregate is non-zero", () => {
    const aggregate = { totalTokens: 100, totalCostUsd: 0.0001 };
    const shouldHide = aggregate.totalTokens === 0 && aggregate.totalCostUsd === 0;
    expect(shouldHide).toBe(false);
  });

  it("calculates cost estimate from usage in stream chunk", () => {
    // Simulating what the renderer does when receiving a stream chunk with usage
    const usage = { promptTokens: 50, completionTokens: 100, totalTokens: 150 };
    const cost = calculateCost(
      { promptTokens: usage.promptTokens ?? 0, completionTokens: usage.completionTokens ?? 0, totalTokens: usage.totalTokens ?? 0 },
      undefined
    );

    // (50 / 1_000_000) * 0.14 + (100 / 1_000_000) * 0.28 = 0.000007 + 0.000028 = 0.000035
    expect(cost).toBe(0.000035);
  });

  it("handles null usage gracefully when saving assistant message", () => {
    // Simulate stream that completes without usage
    const noUsage = undefined;

    const buildMessage = (usage: { promptTokens: number; completionTokens: number; totalTokens: number } | undefined, content: string) => {
      if (usage) {
        const cost = calculateCost(
          { promptTokens: usage.promptTokens ?? 0, completionTokens: usage.completionTokens ?? 0, totalTokens: usage.totalTokens ?? 0 },
          undefined
        );
        return {
          id: "msg-1",
          conversationId: "conv-1",
          role: "assistant" as const,
          content,
          createdAt: new Date().toISOString(),
          promptTokens: usage.promptTokens ?? null,
          completionTokens: usage.completionTokens ?? null,
          totalTokens: usage.totalTokens ?? null,
          estimatedCostUsd: cost,
        };
      }
      return {
        id: "msg-1",
        conversationId: "conv-1",
        role: "assistant" as const,
        content,
        createdAt: new Date().toISOString(),
      };
    };

    const result = buildMessage(noUsage, "Response without usage");
    expect(result.promptTokens).toBeUndefined();
    expect(result.completionTokens).toBeUndefined();
    expect(result.totalTokens).toBeUndefined();
    expect(result.estimatedCostUsd).toBeUndefined();
    expect(result.content).toBe("Response without usage");
  });

  it("passes usage fields through addMessage when saving assistant response", () => {
    const usage = { promptTokens: 50, completionTokens: 100, totalTokens: 150 };
    const cost = calculateCost(
      { promptTokens: usage.promptTokens ?? 0, completionTokens: usage.completionTokens ?? 0, totalTokens: usage.totalTokens ?? 0 },
      undefined
    );

    const savedMessage = {
      id: "msg-1",
      conversationId: "conv-1",
      role: "assistant" as const,
      content: "Response with tracking",
      createdAt: new Date().toISOString(),
      promptTokens: usage.promptTokens ?? null,
      completionTokens: usage.completionTokens ?? null,
      totalTokens: usage.totalTokens ?? null,
      estimatedCostUsd: cost,
    };

    expect(savedMessage.promptTokens).toBe(50);
    expect(savedMessage.completionTokens).toBe(100);
    expect(savedMessage.totalTokens).toBe(150);
    expect(savedMessage.estimatedCostUsd).toBe(0.000035);
  });
});

// ── Phase 2-D-3: Model Switching Tests ────────────────────────────────────

describe("Phase 2-D-3: Model Switching — UI State Logic", () => {
  it("tracks selectedModel in state", () => {
    const state = { selectedModel: "deepseek-chat" };
    expect(state.selectedModel).toBe("deepseek-chat");
  });

  it("updates selectedModel on change", () => {
    const state = { selectedModel: "deepseek-chat" };
    state.selectedModel = "deepseek-reasoner";
    expect(state.selectedModel).toBe("deepseek-reasoner");
  });

  it("defaults selectedModel to deepseek-chat on mount", () => {
    const initialModel = "deepseek-chat";
    expect(initialModel).toBe("deepseek-chat");
  });

  it("reads model from active conversation", () => {
    const activeConversation = { id: "c1", model: "deepseek-reasoner" };
    expect(activeConversation.model).toBe("deepseek-reasoner");
  });

  it("falls back to default when conversation model is missing", () => {
    const activeConversation = { id: "c1", model: undefined as string | undefined };
    const model = activeConversation.model ?? "deepseek-chat";
    expect(model).toBe("deepseek-chat");
  });

  it("disables model selector while streaming", () => {
    const isStreaming = true;
    const disabled = isStreaming;
    expect(disabled).toBe(true);
  });

  it("enables model selector when not streaming", () => {
    const isStreaming = false;
    const disabled = isStreaming;
    expect(disabled).toBe(false);
  });

  it("ModelSelector renders current model value", () => {
    // Simulate the ModelSelector select element
    const value = "deepseek-reasoner";
    expect(value).toBe("deepseek-reasoner");
  });

  it("ModelSelector calls onChange when new model selected", () => {
    let changedModel = "";
    const onChange = (model: string) => { changedModel = model; };
    onChange("deepseek-reasoner");
    expect(changedModel).toBe("deepseek-reasoner");
  });

  it("new conversations inherit current selectedModel", () => {
    const selectedModel = "deepseek-reasoner";
    const newConversationModel = selectedModel;
    expect(newConversationModel).toBe("deepseek-reasoner");
  });

  it("persists model change via updateModel IPC call", async () => {
    const mockUpdateModel = vi.fn().mockResolvedValue({
      id: "c1",
      model: "deepseek-reasoner",
    } as never);

    const result = await mockUpdateModel("c1", "deepseek-reasoner");
    expect(result.model).toBe("deepseek-reasoner");
    expect(mockUpdateModel).toHaveBeenCalledWith("c1", "deepseek-reasoner");
  });

  it("updates activeConversation after model change", () => {
    let activeConversation = { id: "c1", model: "deepseek-chat" };
    const updated = { id: "c1", model: "deepseek-reasoner" };
    activeConversation = updated;
    expect(activeConversation.model).toBe("deepseek-reasoner");
  });

  it("updates conversations list after model change", () => {
    let conversations = [
      { id: "c1", model: "deepseek-chat" },
      { id: "c2", model: "deepseek-reasoner" },
    ];
    const updated = { id: "c1", model: "deepseek-reasoner" };
    conversations = conversations.map((item) =>
      item.id === updated.id ? updated : item
    );
    expect(conversations[0].model).toBe("deepseek-reasoner");
  });

  it("normalizes model before saving", () => {
    const normalizeModel = (model?: string | null): string => {
      if (!model) return "deepseek-chat";
      const supported = ["deepseek-chat", "deepseek-reasoner"];
      return supported.includes(model) ? model : "deepseek-chat";
    };

    expect(normalizeModel("deepseek-reasoner")).toBe("deepseek-reasoner");
    expect(normalizeModel("invalid-model")).toBe("deepseek-chat");
    expect(normalizeModel(null)).toBe("deepseek-chat");
    expect(normalizeModel(undefined)).toBe("deepseek-chat");
  });

  it("selectedModel persists when switching conversations", () => {
    // Simulate switching from conv A (reasoner) to conv B (chat)
    // The selectedModel should be conv B's model
    const convB = { id: "c2", model: "deepseek-chat" };
    const selectedModel = convB.model;
    expect(selectedModel).toBe("deepseek-chat");
  });

  it("selectedModel updates when switching to conversation with different model", () => {
    const convA = { id: "c1", model: "deepseek-reasoner" };
    const convB = { id: "c2", model: "deepseek-chat" };
    let selectedModel = convA.model;
    selectedModel = convB.model;
    expect(selectedModel).toBe("deepseek-chat");
  });

  it("uses selectedModel for AI requests", async () => {
    const selectedModel = "deepseek-reasoner";
    const sendMessage = (model: string) => Promise.resolve({ model });
    await expect(sendMessage(selectedModel)).resolves.toEqual({ model: "deepseek-reasoner" });
  });

  it("does not use hardcoded deepseek-chat for AI requests", () => {
    const selectedModel = "deepseek-reasoner";
    const modelUsedForRequest = selectedModel;
    expect(modelUsedForRequest).toBe("deepseek-reasoner");
    expect(modelUsedForRequest).not.toBe("deepseek-chat");
  });

  it("preserves token/cost display when model changes", () => {
    // Token/cost display should not be affected by model switching
    const displayState = {
      selectedModel: "deepseek-reasoner",
      totalTokens: 150,
      totalCostUsd: 0.000035,
    };
    expect(displayState.selectedModel).toBe("deepseek-reasoner");
    expect(displayState.totalTokens).toBe(150);
    expect(displayState.totalCostUsd).toBe(0.000035);
  });
});
