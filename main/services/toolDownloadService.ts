/**
 * toolDownloadService — safe download service for missing dev tool installers.
 *
 * This module runs ONLY in the main process. It downloads installer/archive
 * files to a user-visible Woden folder inside the user's Downloads directory.
 *
 * Authority:
 *   - main process only — renderer has zero execution authority
 *   - no shell, no subprocess, no install, no repair
 *   - no PATH modification, no admin elevation
 *   - only HTTP(S) GET with redirect following
 *   - destination: C:\Users\<user>\Downloads\Woden\ (no Program Files, no app dir)
 *   - files remain user-visible — user must manually install
 *
 * API:
 *   - openDownloadPage(url) — opens URL in external browser (shell.openExternal)
 *   - downloadTool(toolName, downloadUrl) — downloads file to Downloads/Woden
 */

import { app, shell } from "electron";
import * as https from "node:https";
import * as http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";
import { URL } from "node:url";

// ── Constants ──────────────────────────────────────────────────────────────

const WODEN_DOWNLOAD_DIR = path.join(app.getPath("downloads"), "Woden");

// ── Types ──────────────────────────────────────────────────────────────────

export interface DownloadProgress {
  /** Percentage 0-100 */
  percent: number;
  /** Bytes received so far */
  bytes: number;
  /** Total bytes to receive (0 if unknown) */
  total: number;
}

export type DownloadEventCallback = (event: DownloadEvent) => void;

export type DownloadEvent =
  | { type: "progress"; progress: DownloadProgress }
  | { type: "complete"; filePath: string; fileName: string }
  | { type: "error"; error: string };

// ── Ensure download directory exists ───────────────────────────────────────

function ensureDownloadDir(): string {
  if (!fs.existsSync(WODEN_DOWNLOAD_DIR)) {
    fs.mkdirSync(WODEN_DOWNLOAD_DIR, { recursive: true });
  }
  return WODEN_DOWNLOAD_DIR;
}

// ── Extract filename from URL / response headers ──────────────────────────

function extractFileName(url: string, contentDisposition?: string): string {
  // Try Content-Disposition header first
  if (contentDisposition) {
    const match = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (match && match[1]) {
      return match[1].replace(/['"]/g, "").trim();
    }
  }

  // Fallback: extract from URL path
  try {
    const parsed = new URL(url);
    const basename = path.basename(parsed.pathname);
    if (basename && basename !== "/") {
      // Decode URL-encoded characters
      return decodeURIComponent(basename);
    }
  } catch {
    // ignore
  }

  // Fallback: use sanitized hostname
  try {
    const parsed = new URL(url);
    return `installer-${parsed.hostname}.bin`;
  } catch {
    return "installer.bin";
  }
}

// ── Download file with progress ────────────────────────────────────────────

function downloadFile(
  url: string,
  destDir: string,
  onEvent: DownloadEventCallback
): void {
  const parsedUrl = new URL(url);
  const protocol = parsedUrl.protocol === "https:" ? https : http;

  protocol.get(url, (response) => {
    // Handle redirects
    if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
      const redirectUrl = new URL(response.headers.location, url).toString();
      downloadFile(redirectUrl, destDir, onEvent);
      return;
    }

    if (!response.statusCode || response.statusCode < 200 || response.statusCode >= 300) {
      onEvent({ type: "error", error: `HTTP ${response.statusCode}` });
      return;
    }

    const totalBytes = parseInt(response.headers["content-length"] || "0", 10);
    const fileName = extractFileName(url, response.headers["content-disposition"]);
    const filePath = path.join(destDir, fileName);
    let receivedBytes = 0;

    // Create write stream
    const fileStream = fs.createWriteStream(filePath);

    fileStream.on("error", (err) => {
      onEvent({ type: "error", error: `写入文件失败: ${err.message}` });
    });

    fileStream.on("finish", () => {
      fileStream.close();
      onEvent({ type: "complete", filePath, fileName });
    });

    // Pipe data
    response.on("data", (chunk: Buffer) => {
      receivedBytes += chunk.length;
      const percent = totalBytes > 0 ? Math.round((receivedBytes / totalBytes) * 100) : 0;

      fileStream.write(chunk);

      onEvent({
        type: "progress",
        progress: {
          percent,
          bytes: receivedBytes,
          total: totalBytes,
        },
      });
    });

    response.on("error", (err) => {
      fileStream.close();
      fs.unlink(filePath, () => {}); // Clean up partial file
      onEvent({ type: "error", error: `下载失败: ${err.message}` });
    });

    response.on("end", () => {
      fileStream.end();
    });
  }).on("error", (err) => {
    onEvent({ type: "error", error: `请求失败: ${err.message}` });
  });
}

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Open a URL in the user's default browser.
 * Used for URLs that are download pages (not direct installer links).
 */
export async function openDownloadPage(url: string): Promise<void> {
  await shell.openExternal(url);
}

/**
 * Download a tool installer/archive to Downloads/Woden.
 *
 * @param toolName - Display name (e.g. "FFmpeg") — used for user messages
 * @param downloadUrl - Direct download URL for the installer
 * @param onEvent - Callback for progress/complete/error events
 *
 * @returns The final file path once download completes, or rejects on error
 */
export async function downloadTool(
  toolName: string,
  downloadUrl: string,
  onEvent: DownloadEventCallback
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const destDir = ensureDownloadDir();

    downloadFile(downloadUrl, destDir, (event) => {
      onEvent(event);

      if (event.type === "complete") {
        resolve(event.filePath);
      } else if (event.type === "error") {
        reject(new Error(event.error));
      }
    });
  });
}

/**
 * Get the Woden download directory path.
 */
export function getDownloadDir(): string {
  return ensureDownloadDir();
}