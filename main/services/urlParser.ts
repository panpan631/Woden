/**
 * URL parser service — fetches metadata and readable text from URLs.
 * Supports GitHub, Notion, Figma, web pages, and generic sites.
 * Implements timeouts and size limits for safety.
 */

import { classifyUrl } from "../../shared/ai/enrichUrls";

// ── Constants ─────────────────────────────────────────────────────────────────

const FETCH_TIMEOUT_MS = 10_000;
const MAX_RESPONSE_BYTES = 512_000; // 500 KB
const MAX_READABLE_CHARS = 10_000;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ParsedUrlInfo {
  /** The original URL */
  url: string;
  /** Successfully parsed? */
  success: boolean;
  /** Detected service name, if known */
  service?: string;
  /** Page title (from <title> tag) */
  title?: string;
  /** Plain-text readable content, truncated to MAX_READABLE_CHARS */
  readableContent?: string;
  /** Human-readable description */
  description?: string;
  /** Error message if failed */
  error?: string;
}

export interface UrlDetectionResult {
  hasUrls: boolean;
  urls: string[];
  /** Per-URL extraction results */
  parsed: ParsedUrlInfo[];
}

// ── URL detection ─────────────────────────────────────────────────────────────

const URL_REGEX = /https?:\/\/[^\s,，。、；;！!？?）\)\]》〉》」』】]+/g;

/**
 * Extract all URLs from a text message.
 */
export function detectUrls(text: string): string[] {
  const matches = text.match(URL_REGEX);
  if (!matches) return [];

  // Deduplicate
  return [...new Set(matches.map((url) => url.replace(/[.，,。、；;！!？?）\)]$/, "")))];
}

// ── Fetch & parse ─────────────────────────────────────────────────────────────

/**
 * Parse a single URL and extract its metadata and content.
 * For known services (GitHub, etc.) we attempt API-friendly extraction.
 * Falls back to generic HTML page parsing.
 */
export async function parseUrl(url: string): Promise<ParsedUrlInfo> {
  const base: ParsedUrlInfo = { url, success: false };

  try {
    // Validate URL
    const parsedUrl = new URL(url);

    // Try to classify the URL
    const classification = classifyUrl(url);
    if (classification) {
      base.service = classification.service;
      base.description = classification.description;
    }

    // Fetch content
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "WorkspaceDrawer/1.0 ContextParser",
          "Accept": "text/html,application/xhtml+xml,*/*",
        },
      });

      if (!response.ok) {
        base.error = `HTTP ${response.status}: ${response.statusText}`;
        return base;
      }

      // Read response with size limit
      const reader = response.body?.getReader();
      if (!reader) {
        base.error = "响应体不可读";
        return base;
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.length;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          chunks.push(value.slice(0, MAX_RESPONSE_BYTES - (totalBytes - value.length)));
          break;
        }
        chunks.push(value);
      }

      const text = new TextDecoder("utf-8", { fatal: false }).decode(
        chunks.length === 1 ? chunks[0] : Buffer.concat(chunks)
      );

      // Extract title
      const titleMatch = text.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (titleMatch) {
        base.title = titleMatch[1].trim();
      }

      // Extract readable text (strip HTML tags)
      base.readableContent = extractReadableText(text).slice(0, MAX_READABLE_CHARS);
      base.success = true;

      return base;
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    if (err instanceof Error) {
      if (err.name === "AbortError") {
        base.error = "请求超时";
      } else {
        base.error = err.message;
      }
    } else {
      base.error = "未知错误";
    }
    return base;
  }
}

/**
 * Extract all URLs from a message AND parse them in parallel.
 * Returns combined results.
 */
export async function detectAndParseUrls(text: string): Promise<UrlDetectionResult> {
  const urls = detectUrls(text);

  if (urls.length === 0) {
    return { hasUrls: false, urls: [], parsed: [] };
  }

  const parsed = await Promise.all(urls.map((url) => parseUrl(url)));

  return {
    hasUrls: true,
    urls,
    parsed,
  };
}

// ── HTML text extraction ──────────────────────────────────────────────────────

function extractReadableText(html: string): string {
  // Remove scripts, styles, and other non-content elements
  let text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "");

  // Replace common block-level tags with newlines
  text = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n\n");

  // Strip remaining HTML tags
  text = text.replace(/<[^>]*>/g, "");

  // Decode common entities
  text = text
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

  // Collapse whitespace
  text = text.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();

  return text;
}
