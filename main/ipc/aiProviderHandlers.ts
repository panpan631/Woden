import { ipcMain } from "electron";
import * as repo from "../../database/aiProviderRepository";
import type { AiProviderRecord, AiProviderKind } from "../../database/aiProviderRepository";
import { initAIClient } from "../services/ai/aiClient";

interface ProviderInput {
  name: string;
  provider: AiProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Strip internal-only encryptedApiKey before exposing to renderer.
 */
function toClientRecord(record: AiProviderRecord): AiProviderRecord {
  return { ...record, encryptedApiKey: "" };
}

export function registerAiProviderHandlers(): void {
  ipcMain.handle("aiProvider:list", (): AiProviderRecord[] =>
    repo.listProviders().map(toClientRecord)
  );
  ipcMain.handle("aiProvider:getActive", (): AiProviderRecord | null => {
    const provider = repo.getActiveProvider();
    return provider ? toClientRecord(provider) : null;
  });
  ipcMain.handle("aiProvider:setActive", (_event, id: string): AiProviderRecord | null => {
    const provider = repo.setActiveProvider(id);
    if (provider) {
      initAIClient(provider.provider);
    }
    return provider ? toClientRecord(provider) : null;
  });
  ipcMain.handle("aiProvider:create", (_event, input: ProviderInput): AiProviderRecord =>
    toClientRecord(repo.createProvider(input))
  );
  ipcMain.handle("aiProvider:update", (_event, id: string, input: Partial<ProviderInput>): AiProviderRecord | null => {
    const updated = repo.updateProvider(id, input);
    return updated ? toClientRecord(updated) : null;
  });
  ipcMain.handle("aiProvider:delete", (_event, id: string): boolean =>
    repo.deleteProvider(id)
  );
}