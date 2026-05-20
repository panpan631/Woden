/**
 * Crash Logger — Phase 3-C
 *
 * Tests for CrashLogger singleton service.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { CrashLogger } from "../main/services/crashLogger";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

// ── Helpers ───────────────────────────────────────────────────────────────────

function tmpDir(): string {
  const dir = path.join(
    os.tmpdir(),
    `crash-logger-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readStateFile(dir: string): any {
  const filePath = path.join(dir, "woden-crash-logs.json");
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("CrashLogger", () => {
  let dir: string;
  let logger: CrashLogger;

  beforeEach(() => {
    dir = tmpDir();
    CrashLogger.init(dir, "1.0.0-test");
    logger = CrashLogger.getInstance();
  });

  afterEach(() => {
    CrashLogger.reset();
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  // ── Singleton ───────────────────────────────────────────────────────────

  describe("singleton", () => {
    it("should return the same instance from getInstance", () => {
      const a = CrashLogger.getInstance();
      const b = CrashLogger.getInstance();
      expect(a).toBe(b);
    });

    it("should create a new instance after reset", () => {
      const oldId = logger.getLogCount();
      CrashLogger.reset();
      const newDir = tmpDir();
      CrashLogger.init(newDir, "1.0.0-test");
      const fresh = CrashLogger.getInstance();
      expect(fresh).not.toBe(logger);
      expect(fresh.getLogCount()).toBe(0);
      // Clean up the extra temp dir
      try {
        fs.rmSync(newDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    });

    it("should return existing instance from repeated init", () => {
      const same = CrashLogger.init(dir, "2.0.0");
      expect(same).toBe(logger);
    });

    it("should throw if getInstance is called before init", () => {
      CrashLogger.reset();
      expect(() => CrashLogger.getInstance()).toThrow(
        "CrashLogger not initialized",
      );
    });
  });

  // ── Init ────────────────────────────────────────────────────────────────

  describe("init", () => {
    it("should create an empty log file", () => {
      const state = readStateFile(dir);
      expect(state).not.toBeNull();
      expect(state.logs).toEqual([]);
      expect(state.counter).toBe(0);
    });

    it("should set the file path correctly", () => {
      expect(logger.getFilePath()).toBe(path.join(dir, "woden-crash-logs.json"));
    });
  });

  // ── getFilePath ─────────────────────────────────────────────────────────

  describe("getFilePath", () => {
    it("should return the correct log file path", () => {
      expect(logger.getFilePath()).toBe(path.join(dir, "woden-crash-logs.json"));
    });
  });

  // ── logError ────────────────────────────────────────────────────────────

  describe("logError", () => {
    it("should log an error with context message and stack", () => {
      const err = new Error("Something broke");
      logger.logError("During file read", err);

      const logs = logger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].level).toBe("error");
      expect(logs[0].message).toBe("During file read");
      expect(logs[0].stack).toBe(err.stack);
      expect(logs[0].id).toBeDefined();
      expect(logs[0].timestamp).toBeDefined();
      expect(logs[0].appVersion).toBe("1.0.0-test");
    });

    it("should include extra context when provided", () => {
      const err = new Error("Parse error");
      logger.logError("While parsing", err, { file: "data.json", line: 42 });

      const logs = logger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].context).toBe(
        JSON.stringify({ file: "data.json", line: 42 }),
      );
    });

    it("should handle empty context message", () => {
      const err = new Error("Oops");
      logger.logError("", err);
      expect(logger.getLogs()[0].message).toBe("");
    });

    it("should handle error without a stack", () => {
      const err = new Error("No stack");
      err.stack = undefined;
      logger.logError("test", err);
      expect(logger.getLogs()[0].stack).toBeUndefined();
    });
  });

  // ── logWarn ─────────────────────────────────────────────────────────────

  describe("logWarn", () => {
    it("should log a warning message", () => {
      logger.logWarn("Deprecated API used");
      const logs = logger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].level).toBe("warn");
      expect(logs[0].message).toBe("Deprecated API used");
      expect(logs[0].stack).toBeUndefined();
    });

    it("should include extra context when provided", () => {
      logger.logWarn("Deprecated", { api: "oldMethod", version: "1.x" });
      expect(logger.getLogs()[0].context).toBe(
        JSON.stringify({ api: "oldMethod", version: "1.x" }),
      );
    });
  });

  // ── logInfo ─────────────────────────────────────────────────────────────

  describe("logInfo", () => {
    it("should log an info message", () => {
      logger.logInfo("App started");
      const logs = logger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].level).toBe("info");
      expect(logs[0].message).toBe("App started");
    });
  });

  // ── getLogs order ───────────────────────────────────────────────────────

  describe("getLogs order", () => {
    it("should return logs newest first", () => {
      logger.logInfo("First");
      logger.logWarn("Second");
      logger.logError("Third", new Error("test"));

      const logs = logger.getLogs();
      expect(logs).toHaveLength(3);
      expect(logs[0].message).toBe("Third"); // newest first
      expect(logs[1].message).toBe("Second");
      expect(logs[2].message).toBe("First"); // oldest last
    });
  });

  // ── getLogCount ─────────────────────────────────────────────────────────

  describe("getLogCount", () => {
    it("should return 0 when there are no logs", () => {
      expect(logger.getLogCount()).toBe(0);
    });

    it("should return the correct count", () => {
      logger.logInfo("A");
      logger.logWarn("B");
      expect(logger.getLogCount()).toBe(2);
    });
  });

  // ── clearLogs ───────────────────────────────────────────────────────────

  describe("clearLogs", () => {
    it("should remove all entries", () => {
      logger.logError("Error 1", new Error("e1"));
      logger.logWarn("Warning 1");
      expect(logger.getLogCount()).toBe(2);

      logger.clearLogs();
      expect(logger.getLogCount()).toBe(0);
      expect(logger.getLogs()).toEqual([]);
    });

    it("should persist the empty state to disk", () => {
      logger.logInfo("test");
      logger.clearLogs();

      const state = readStateFile(dir);
      expect(state).not.toBeNull();
      expect(state.logs).toEqual([]);
      expect(state.counter).toBe(0);
    });
  });

  // ── Disk persistence ────────────────────────────────────────────────────

  describe("disk persistence", () => {
    it("should persist entries to disk", () => {
      logger.logError("test", new Error("Persistent"));

      // Flush sync to ensure data is written
      logger.flushSync();

      const state = readStateFile(dir);
      expect(state).not.toBeNull();
      expect(state.logs).toHaveLength(1);
      expect(state.logs[0].message).toBe("test");
    });
  });

  // ── installGlobalHandlers ───────────────────────────────────────────────

  describe("installGlobalHandlers", () => {
    it("should install handlers without error", () => {
      expect(() => logger.installGlobalHandlers()).not.toThrow();
    });

    it("should not throw on second call", () => {
      logger.installGlobalHandlers();
      expect(() => logger.installGlobalHandlers()).not.toThrow();
    });
  });

  // ── File corruption recovery ────────────────────────────────────────────

  describe("file corruption recovery", () => {
    it("should recover from a corrupted log file", () => {
      // Write corrupted data to disk
      const filePath = path.join(dir, "woden-crash-logs.json");
      fs.writeFileSync(filePath, "not-valid-json{", "utf-8");

      // Create a new logger from corrupted file — need to reset first
      CrashLogger.reset();
      CrashLogger.init(dir, "1.0.0-test");
      const newLogger = CrashLogger.getInstance();
      expect(newLogger.getLogCount()).toBe(0);

      // Should still be able to log
      newLogger.logInfo("After corruption");
      expect(newLogger.getLogCount()).toBe(1);
    });

    it("should start fresh if the file exceeds the size limit", () => {
      const filePath = path.join(dir, "woden-crash-logs.json");
      // Write a file that exceeds MAX_LOG_FILE_SIZE (1MB)
      const largeContent = Buffer.alloc(1_024 * 1_024 + 1)
        .fill("x")
        .toString();
      fs.writeFileSync(filePath, largeContent, "utf-8");

      // Create a new logger from oversized file
      CrashLogger.reset();
      CrashLogger.init(dir, "1.0.0-test");
      const newLogger = CrashLogger.getInstance();
      expect(newLogger.getLogCount()).toBe(0);
    });
  });

  // ── Concurrent safety ───────────────────────────────────────────────────

  describe("concurrent safety", () => {
    it("should handle many rapid log calls", () => {
      const count = 100;
      for (let i = 0; i < count; i++) {
        logger.logInfo(`Entry ${i}`);
      }
      expect(logger.getLogCount()).toBe(count);
      // Newest first
      const logs = logger.getLogs();
      expect(logs[0].message).toBe(`Entry ${count - 1}`);
      expect(logs[logs.length - 1].message).toBe("Entry 0");
    });
  });

  // ── Edge cases ──────────────────────────────────────────────────────────

  describe("edge cases", () => {
    it("should handle very long messages", () => {
      const longMsg = "x".repeat(10000);
      logger.logInfo(longMsg);
      const logs = logger.getLogs();
      expect(logs[0].message).toBe(longMsg);
    });

    it("should handle special characters", () => {
      const msg = "Line1\nLine2\tTabbed\n\"quoted\"\\backslash\u00e9";
      logger.logWarn(msg);
      const logs = logger.getLogs();
      expect(logs[0].message).toBe(msg);
    });
  });

  // ── Memory limit enforcement ────────────────────────────────────────────

  describe("memory limit enforcement", () => {
    it("should cap entries at MAX_LOG_ENTRIES (200)", () => {
      const max = 200;
      // Log more than max
      for (let i = 0; i < max + 50; i++) {
        logger.logInfo(`Entry ${i}`);
      }
      // Should only keep max entries
      expect(logger.getLogCount()).toBe(max);
      // Newest first — oldest entries (0-49) should be gone
      const logs = logger.getLogs();
      expect(logs[logs.length - 1].message).toBe(`Entry ${50}`); // oldest kept
      expect(logs[0].message).toBe(`Entry ${max + 49}`); // newest
    });
  });

  // ── Convenience export ──────────────────────────────────────────────────

  describe("convenience logError export", () => {
    it("should log via the convenience function", async () => {
      const { logError } = await import("../main/services/crashLogger");

      const err = new Error("Convenience test");
      const entry = logError("From convenience fn", err);
      expect(entry).not.toBeNull();
      expect(entry!.level).toBe("error");
      expect(entry!.message).toBe("From convenience fn");
      expect(entry!.stack).toBe(err.stack);
    });

    it("should return null if logger is not initialized", async () => {
      const { logError } = await import("../main/services/crashLogger");
      CrashLogger.reset();
      const result = logError("test", new Error("noop"));
      expect(result).toBeNull();
    });
  });
});
