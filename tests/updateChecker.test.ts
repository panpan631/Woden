/**
 * Tests for updateChecker service — Phase 3-B
 *
 * Covers:
 * 1. Returns UpdateInfo when newer version available
 * 2. Returns null when already on latest version
 * 3. Returns null on network error (graceful failure)
 * 4. Returns null on malformed API response
 * 5. Version comparison works correctly (1.0.0 < 1.1.0 < 2.0.0)
 * 6. Timeout returns null after 5 seconds
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ── Mock fetch ──────────────────────────────────────────────────────────────

const originalFetch = globalThis.fetch;

function mockFetch(response: Partial<Response> | Error) {
  if (response instanceof Error) {
    globalThis.fetch = vi.fn().mockRejectedValue(response);
  } else {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn(),
      ...response,
    } as Response);
  }
}

function mockFetchJson(data: unknown) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: vi.fn().mockResolvedValue(data),
  } as unknown as Response);
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

// ── Dynamically import the module (isolate per test) ────────────────────────

async function importUpdateChecker() {
  // We need to bypass vitest's module cache to get a fresh version each time.
  // Using a dynamic import with a cache-busting query param.
  const mod = await import("../main/services/updateChecker?test=" + Date.now());
  return mod;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeTag(version: string) {
  return `v${version}`;
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("updateChecker", () => {
  describe("Version comparison (compareVersions)", () => {
    it("should return negative when a < b", async () => {
      const { compareVersions } = await importUpdateChecker();
      expect(compareVersions("1.0.0", "1.1.0")).toBeLessThan(0);
      expect(compareVersions("1.0.0", "2.0.0")).toBeLessThan(0);
      expect(compareVersions("0.9.9", "1.0.0")).toBeLessThan(0);
    });

    it("should return positive when a > b", async () => {
      const { compareVersions } = await importUpdateChecker();
      expect(compareVersions("1.1.0", "1.0.0")).toBeGreaterThan(0);
      expect(compareVersions("2.0.0", "1.0.0")).toBeGreaterThan(0);
      expect(compareVersions("1.0.0", "0.9.9")).toBeGreaterThan(0);
    });

    it("should return 0 when a === b", async () => {
      const { compareVersions } = await importUpdateChecker();
      expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
      expect(compareVersions("0.0.0", "0.0.0")).toBe(0);
      expect(compareVersions("2.5.10", "2.5.10")).toBe(0);
    });

    it("should handle versions with 'v' prefix", async () => {
      const { compareVersions } = await importUpdateChecker();
      expect(compareVersions("v1.0.0", "1.1.0")).toBeLessThan(0);
      expect(compareVersions("1.1.0", "v1.0.0")).toBeGreaterThan(0);
      expect(compareVersions("v1.0.0", "v1.0.0")).toBe(0);
    });
  });

  describe("checkForUpdates", () => {
    it("should return UpdateInfo when newer version available", async () => {
      const releaseData = {
        tag_name: "v2.0.0",
        html_url: "https://github.com/panpan631/woden/releases/tag/v2.0.0",
        body: "Release notes for v2.0.0",
      };
      mockFetchJson(releaseData);

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).not.toBeNull();
      expect(result!.currentVersion).toBe("1.0.0");
      expect(result!.latestVersion).toBe("2.0.0");
      expect(result!.releaseUrl).toBe(
        "https://github.com/panpan631/woden/releases/tag/v2.0.0",
      );
      expect(result!.releaseNotes).toBe("Release notes for v2.0.0");
    });

    it("should return null when already on latest version", async () => {
      const releaseData = {
        tag_name: "v1.0.0",
        html_url: "https://github.com/panpan631/woden/releases/tag/v1.0.0",
        body: "Current release",
      };
      mockFetchJson(releaseData);

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should return null when current version is newer than latest", async () => {
      const releaseData = {
        tag_name: "v0.9.0",
        html_url: "https://github.com/panpan631/woden/releases/tag/v0.9.0",
        body: "Old release",
      };
      mockFetchJson(releaseData);

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should return null on network error (graceful failure)", async () => {
      mockFetch(new Error("Network error"));

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should return null on HTTP error status", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      } as Response);

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should return null on malformed API response (missing tag_name)", async () => {
      mockFetchJson({ html_url: "https://example.com", body: "Notes" });

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should return null on malformed API response (not an object)", async () => {
      mockFetchJson("not an object");

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should return null on malformed tag_name", async () => {
      mockFetchJson({
        tag_name: "invalid-tag",
        html_url: "https://example.com",
        body: "Notes",
      });

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0");

      expect(result).toBeNull();
    });

    it("should timeout after 5 seconds", async () => {
      // Mock a fetch that never resolves but respects AbortSignal
      globalThis.fetch = vi.fn().mockImplementation(
        (_url: string, opts?: RequestInit) =>
          new Promise((_resolve, reject) => {
            if (opts?.signal) {
              (opts.signal as AbortSignal).addEventListener("abort", () => {
                reject(new DOMException("Aborted", "AbortError"));
              });
            }
          }),
      );

      const { checkForUpdates } = await importUpdateChecker();
      const result = await checkForUpdates("1.0.0", 100); // Fast timeout for test

      // Should return null due to timeout
      expect(result).toBeNull();
    }, 2000); // Allow 2s for the 100ms timeout test
  });
});
