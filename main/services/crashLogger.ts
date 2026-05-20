/**
 * Crash Logger — Phase 3-C
 *
 * Local error log file with auto-capture of uncaught exceptions
 * and unhandled promise rejections. Logs are stored in a JSON file
 * under userData, with automatic size management.
 *
 * Pure service: no IPC, no renderer dependencies.
 */

import fs from "node:fs";
import path from "node:path";

// ── Types ─────────────────────────────────────────────────────────────────────

export type LogLevel = "error" | "warn" | "info";

export interface CrashLogEntry {
  id: string;
  level: LogLevel;
  message: string;
  stack?: string;
  /** Additional context data as JSON string */
  context?: string;
  timestamp: string;
  appVersion?: string;
}

export interface CrashLogState {
  logs: CrashLogEntry[];
  /** Running counter for ID generation */
  counter: number;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_LOG_FILE_SIZE = 1_024 * 1_024; // 1 MB
const MAX_LOG_ENTRIES = 200;
const LOG_FILE_NAME = "woden-crash-logs.json";

// ── Logger instance ───────────────────────────────────────────────────────────

let loggerInstance: CrashLogger | null = null;

export class CrashLogger {
  private userDataPath: string;
  private filePath: string;
  private appVersion: string;
  private logs: CrashLogEntry[];
  private counter: number;
  private installed = false;

  private constructor(userDataPath: string, appVersion: string) {
    this.userDataPath = userDataPath;
    this.filePath = path.join(userDataPath, LOG_FILE_NAME);
    this.appVersion = appVersion;
    const state = this.loadState();
    this.logs = state.logs;
    this.counter = state.counter;
    // Ensure the file exists immediately after construction
    void this.ensureFile();
  }

  /**
   * Ensure the log file exists with an empty state.
   * Called during construction so file operations are always safe.
   */
  private ensureFile(): void {
    try {
      if (!fs.existsSync(this.filePath)) {
        const dir = path.dirname(this.filePath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(this.filePath, JSON.stringify({ logs: [], counter: 0 }, null, 2), "utf-8");
      }
    } catch {
      // Best-effort
    }
  }

  // ── Initialization ───────────────────────────────────────────────────────

  /**
   * Initialize the crash logger (singleton).
   * Must be called once during app startup.
   */
  static init(userDataPath: string, appVersion: string): CrashLogger {
    if (!loggerInstance) {
      loggerInstance = new CrashLogger(userDataPath, appVersion);
    }
    return loggerInstance;
  }

  /** Get the singleton instance. Throws if not initialized. */
  static getInstance(): CrashLogger {
    if (!loggerInstance) {
      throw new Error("CrashLogger not initialized. Call CrashLogger.init() first.");
    }
    return loggerInstance;
  }

  /**
   * Reset the singleton (for testing only).
   * Destroys the current instance so the next init() creates a fresh one.
   */
  static reset(): void {
    loggerInstance = null;
  }

  // ── Public API ──────────────────────────────────────────────────────────

  /**
   * Install global error handlers.
   * Call once during app startup.
   */
  installGlobalHandlers(): void {
    if (this.installed) return;
    this.installed = true;

    process.on("uncaughtException", (error: Error) => {
      this.logError("Uncaught Exception", error);
      // Give the logger a moment to write before potentially crashing
      this.flushSync();
    });

    process.on("unhandledRejection", (reason: unknown) => {
      const error =
        reason instanceof Error
          ? reason
          : new Error(String(reason));
      this.logError("Unhandled Rejection", error);
      this.flushSync();
    });
  }

  /**
   * Log an error entry.
   */
  logError(context: string, error: Error, extraContext?: Record<string, unknown>): CrashLogEntry {
    return this.addEntry("error", context, error.stack, extraContext);
  }

  /**
   * Log a warning entry.
   */
  logWarn(message: string, extraContext?: Record<string, unknown>): CrashLogEntry {
    return this.addEntry("warn", message, undefined, extraContext);
  }

  /**
   * Log an info entry.
   */
  logInfo(message: string, extraContext?: Record<string, unknown>): CrashLogEntry {
    return this.addEntry("info", message, undefined, extraContext);
  }

  /**
   * Get all log entries, newest first.
   */
  getLogs(): CrashLogEntry[] {
    return [...this.logs].reverse();
  }

  /**
   * Get the total count of log entries.
   */
  getLogCount(): number {
    return this.logs.length;
  }

  /**
   * Clear all logs.
   */
  clearLogs(): void {
    this.logs = [];
    this.counter = 0;
    this.saveState();
  }

  /**
   * Get the log file path (for display purposes).
   */
  getFilePath(): string {
    return this.filePath;
  }

  /**
   * Synchronous flush — writes state to disk immediately.
   * Used before crash to ensure logs are persisted.
   */
  flushSync(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const state: CrashLogState = { logs: this.logs, counter: this.counter };
      fs.writeFileSync(this.filePath, JSON.stringify(state, null, 2), "utf-8");
    } catch {
      // Silently fail — can't log while crashing
    }
  }

  // ── Private helpers ─────────────────────────────────────────────────────

  private addEntry(
    level: LogLevel,
    message: string,
    stack?: string,
    extraContext?: Record<string, unknown>,
  ): CrashLogEntry {
    this.counter++;
    const id = `log-${Date.now()}-${this.counter}`;

    const entry: CrashLogEntry = {
      id,
      level,
      message,
      stack,
      context: extraContext ? JSON.stringify(extraContext) : undefined,
      timestamp: new Date().toISOString(),
      appVersion: this.appVersion,
    };

    this.logs.push(entry);

    // Trim if exceeded limits
    if (this.logs.length > MAX_LOG_ENTRIES) {
      this.logs = this.logs.slice(-MAX_LOG_ENTRIES);
    }

    // Auto-save (async)
    this.saveStateAsync();

    return entry;
  }

  private loadState(): CrashLogState {
    try {
      if (fs.existsSync(this.filePath)) {
        const stat = fs.statSync(this.filePath);
        if (stat.size > MAX_LOG_FILE_SIZE) {
          // File too large — start fresh
          return { logs: [], counter: 0 };
        }
        const raw = fs.readFileSync(this.filePath, "utf-8");
        const state = JSON.parse(raw) as CrashLogState;
        return {
          logs: Array.isArray(state.logs) ? state.logs : [],
          counter: typeof state.counter === "number" ? state.counter : 0,
        };
      }
    } catch {
      // Corrupt or missing — start fresh
    }
    return { logs: [], counter: 0 };
  }

  private saveStateAsync(): void {
    // Use next tick to avoid blocking
    process.nextTick(() => this.flushSync());
  }

  private saveState(): void {
    this.flushSync();
  }
}

// ── Convenience exports ───────────────────────────────────────────────────────

/**
 * Quick-access function to log an error from anywhere in main process.
 * Safe to call before CrashLogger is initialized (will no-op).
 */
export function logError(context: string, error: Error, extraContext?: Record<string, unknown>): CrashLogEntry | null {
  try {
    const logger = CrashLogger.getInstance();
    return logger.logError(context, error, extraContext);
  } catch {
    return null;
  }
}
