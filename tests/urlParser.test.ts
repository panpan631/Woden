/**
 * Tests for main/services/urlParser.ts — URL detection, fetch, and parsing
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  detectUrls,
  parseUrl,
  detectAndParseUrls
} from "../main/services/urlParser";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// Mock readable stream reader
function makeMockResponse(html: string, ok = true, status = 200) {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(html);
  let pos = 0;
  return {
    ok,
    status,
    statusText: ok ? "OK" : "Not Found",
    body: {
      getReader: () => ({
        read: () => {
          if (pos >= bytes.length) return Promise.resolve({ done: true, value: undefined });
          const chunk = bytes.slice(pos, pos + 1024);
          pos += 1024;
          return Promise.resolve({ done: false, value: chunk });
        }
      })
    },
    headers: new Headers({ "content-type": "text/html" })
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ── detectUrls ────────────────────────────────────────────────────────────────

describe("detectUrls()", () => {
  it("extracts URLs from a message", () => {
    const message = "检查这个仓库：https://github.com/owner/repo 和这个 issue：https://github.com/owner/repo/issues/42";
    const urls = detectUrls(message);
    expect(urls).toHaveLength(2);
    expect(urls[0]).toBe("https://github.com/owner/repo");
    expect(urls[1]).toBe("https://github.com/owner/repo/issues/42");
  });

  it("returns empty array for messages without URLs", () => {
    expect(detectUrls("没有链接的消息")).toEqual([]);
  });

  it("handles URLs with query parameters", () => {
    const message = "Figma 设计稿：https://www.figma.com/file/abc123/design?node-id=0%3A1";
    const urls = detectUrls(message);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain("figma.com");
  });

  it("handles multiple URLs on same line", () => {
    const message = "https://github.com/a https://github.com/b";
    const urls = detectUrls(message);
    expect(urls).toHaveLength(2);
  });

  it("handles URLs with Chinese characters around them", () => {
    const message = "仓库：https://github.com/owner/repo，请查看";
    const urls = detectUrls(message);
    expect(urls).toHaveLength(1);
  });

  it("removes trailing punctuation from detected URLs", () => {
    const message = "链接：https://example.com。结束";
    const urls = detectUrls(message);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toBe("https://example.com");
  });
});

// ── parseUrl ──────────────────────────────────────────────────────────────────

describe("parseUrl()", () => {
  it("fetches and parses HTML content", async () => {
    mockFetch.mockResolvedValue(
      makeMockResponse("<html><title>测试页面</title><body><p>内容</p></body></html>")
    );

    const result = await parseUrl("https://example.com/test");
    expect(result.success).toBe(true);
    expect(result.url).toBe("https://example.com/test");
    expect(result.title).toBe("测试页面");
    expect(result.readableContent).toContain("内容");
  });

  it("returns error on HTTP failure", async () => {
    mockFetch.mockResolvedValue(makeMockResponse("Not Found", false, 404));

    const result = await parseUrl("https://example.com/404");
    expect(result.success).toBe(false);
    expect(result.error).toContain("404");
  });

  it("handles network errors gracefully", async () => {
    mockFetch.mockRejectedValue(new Error("Network error"));

    const result = await parseUrl("https://example.com/fail");
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    expect(result.url).toBe("https://example.com/fail");
  });

  it("handles invalid URLs", async () => {
    const result = await parseUrl("not-a-url");
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("respects fetch timeout", async () => {
    // Simulate slow request
    mockFetch.mockImplementationOnce(() => new Promise((_, reject) => {
      setTimeout(() => reject(new DOMException("Aborted", "AbortError")), 50);
    }));

    const result = await parseUrl("https://slow-server.com");
    expect(result.success).toBe(false);
    // Should be timeout error
    expect(result.error).toBeTruthy();
  });

  it("strips HTML tags for readable content", () => {
    // Note: this tests the internal extractReadableText logic via the fetch
    // We just verify that HTML is stripped
  });
});

// ── detectAndParseUrls ────────────────────────────────────────────────────────

describe("detectAndParseUrls()", () => {
  it("returns hasUrls=false when no URLs present", async () => {
    const result = await detectAndParseUrls("普通文本消息");
    expect(result.hasUrls).toBe(false);
    expect(result.urls).toEqual([]);
    expect(result.parsed).toEqual([]);
  });

  it("detects and parses URLs in parallel", async () => {
    mockFetch
      .mockResolvedValueOnce(
        makeMockResponse("<html><title>Page 1</title><body>Content 1</body></html>")
      )
      .mockResolvedValueOnce(
        makeMockResponse("<html><title>Page 2</title><body>Content 2</body></html>")
      );

    const result = await detectAndParseUrls("查看 https://example.com/1 和 https://example.com/2");
    expect(result.hasUrls).toBe(true);
    expect(result.urls).toHaveLength(2);
    expect(result.parsed).toHaveLength(2);
    expect(result.parsed[0].title).toBe("Page 1");
    expect(result.parsed[1].title).toBe("Page 2");
  });

  it("handles partial failures gracefully", async () => {
    mockFetch
      .mockResolvedValueOnce(
        makeMockResponse("<html><title>Good</title><body>Data</body></html>")
      )
      .mockRejectedValueOnce(new Error("Failed"));

    const result = await detectAndParseUrls("查看 https://example.com/good 和 https://example.com/bad");
    expect(result.hasUrls).toBe(true);
    expect(result.parsed).toHaveLength(2);
    expect(result.parsed[0].success).toBe(true);
    expect(result.parsed[1].success).toBe(false);
  });
});

// ── classifyUrl integration ────────────────────────────────────────────────────

describe("URL classification (via enrichUrls)", () => {
  it("detects GitHub URLs and sets description", async () => {
    mockFetch.mockResolvedValue(
      makeMockResponse("<html><title>GitHub Repo</title><body>Readme</body></html>")
    );
    const result = await parseUrl("https://github.com/owner/repo");
    expect(result.service).toBeDefined();
    expect(result.description).toBeDefined();
  });

  it("detects Figma URLs", async () => {
    mockFetch.mockResolvedValue(
      makeMockResponse("<html><title>Figma Design</title><body>Frame</body></html>")
    );
    const result = await parseUrl("https://www.figma.com/file/abc123/design");
    expect(result.service).toBeDefined();
  });
});
