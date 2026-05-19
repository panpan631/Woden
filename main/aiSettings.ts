import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { AiSettings } from "../shared/types";

const DEFAULT_SETTINGS: AiSettings = {
  apiKey: "",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-chat"
};

interface PersistedSettings {
  encryptedApiKey?: string;
  apiKey?: string;
  baseUrl: string;
  model: string;
}

function getSettingsPath(userDataPath: string): string {
  return path.join(userDataPath, "ai-settings.json");
}

export async function getAiSettings(userDataPath: string): Promise<AiSettings> {
  const filePath = getSettingsPath(userDataPath);

  if (!existsSync(filePath)) {
    return { ...DEFAULT_SETTINGS };
  }

  try {
    const content = await readFile(filePath, "utf-8");
    const raw = JSON.parse(content) as PersistedSettings;

    let apiKey = "";

    if (raw.encryptedApiKey) {
      try {
        const { safeStorage } = require("electron") as typeof import("electron");
        if (safeStorage.isEncryptionAvailable()) {
          const buf = Buffer.from(raw.encryptedApiKey, "base64");
          apiKey = safeStorage.decryptString(buf);
        }
      } catch {
        // Fallback: treat as plaintext if decryption fails
        apiKey = raw.encryptedApiKey;
      }
    } else if (raw.apiKey) {
      apiKey = raw.apiKey;
    }

    return {
      apiKey,
      baseUrl: raw.baseUrl || DEFAULT_SETTINGS.baseUrl,
      model: raw.model || DEFAULT_SETTINGS.model
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveAiSettings(
  userDataPath: string,
  settings: AiSettings
): Promise<void> {
  const filePath = getSettingsPath(userDataPath);
  await mkdir(path.dirname(filePath), { recursive: true });

  const persisted: PersistedSettings = {
    baseUrl: settings.baseUrl,
    model: settings.model
  };

  if (settings.apiKey) {
    try {
      const { safeStorage } = require("electron") as typeof import("electron");
      if (safeStorage.isEncryptionAvailable()) {
        const encrypted = safeStorage.encryptString(settings.apiKey);
        persisted.encryptedApiKey = encrypted.toString("base64");
      } else {
        persisted.apiKey = settings.apiKey;
      }
    } catch {
      persisted.apiKey = settings.apiKey;
    }
  }

  await writeFile(filePath, JSON.stringify(persisted, null, 2), "utf-8");
}
