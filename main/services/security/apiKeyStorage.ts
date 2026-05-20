/**
 * API Key Secure Storage
 *
 * Uses Electron's safeStorage to encrypt/decrypt API keys at rest.
 * Falls back to base64 encoding when safeStorage is unavailable.
 *
 * Phase Pre-Skill-2 Stabilization — Task 2: Secure API Key Storage
 */

import { safeStorage } from "electron";

const KEY_PREFIX_ENCRYPTED = "enc:";
const KEY_PREFIX_FALLBACK = "b64:";

/**
 * Encrypt an API key for storage.
 * Uses Electron safeStorage.encryptString() when available.
 * Falls back to base64 encoding when safeStorage is not available.
 */
export function encryptApiKey(plaintext: string): string {
  if (!plaintext) return "";

  try {
    if (safeStorage?.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(plaintext);
      return KEY_PREFIX_ENCRYPTED + encrypted.toString("base64");
    }
  } catch {
    // safeStorage failed — fall through to fallback
  }

  // Fallback: base64 encode (obfuscation, not encryption)
  const encoded = Buffer.from(plaintext, "utf-8").toString("base64");
  return KEY_PREFIX_FALLBACK + encoded;
}

/**
 * Decrypt an API key for use.
 * Supports both encrypted (prefixed "enc:") and fallback (prefixed "b64:") formats.
 * Legacy plaintext keys (no prefix) are returned as-is for backward compatibility.
 */
export function decryptApiKey(stored: string): string {
  if (!stored) return "";

  // Legacy plaintext — return as-is
  if (!stored.startsWith(KEY_PREFIX_ENCRYPTED) && !stored.startsWith(KEY_PREFIX_FALLBACK)) {
    return stored;
  }

  // Encrypted via safeStorage
  if (stored.startsWith(KEY_PREFIX_ENCRYPTED)) {
    try {
      if (safeStorage?.isEncryptionAvailable()) {
        const raw = Buffer.from(stored.slice(KEY_PREFIX_ENCRYPTED.length), "base64");
        return safeStorage.decryptString(raw);
      }
    } catch {
      // Decryption failed — return empty
    }
    return "";
  }

  // Fallback base64
  if (stored.startsWith(KEY_PREFIX_FALLBACK)) {
    try {
      return Buffer.from(stored.slice(KEY_PREFIX_FALLBACK.length), "base64").toString("utf-8");
    } catch {
      return "";
    }
  }

  return stored;
}

/**
 * Check whether strong encryption is available on this platform.
 */
export function isEncryptionAvailable(): boolean {
  try {
    return safeStorage?.isEncryptionAvailable() ?? false;
  } catch {
    return false;
  }
}