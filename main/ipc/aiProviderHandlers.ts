import { ipcMain } from "electron";
import * as repo from "../../database/aiProviderRepository";
import type { AiProviderRecord, AiProviderKind } from "../../database/aiProviderRepository";

interface ProviderInput {
  name: string;
  provider: AiProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export function registerAiProviderHandlers(): void {
  ipcMain.handle("aiProvider:list", (): AiProviderRecord[] => repo.listProviders());
  ipcMain.handle("aiProvider:getActive", (): AiProviderRecord | null => repo.getActiveProvider());
  ipcMain.handle("aiProvider:setActive", (_event, id: string): AiProviderRecord | null => repo.setActiveProvider(id));
  ipcMain.handle("aiProvider:create", (_event, input: ProviderInput): AiProviderRecord => repo.createProvider(input));
  ipcMain.handle("aiProvider:update", (_event, id: string, input: Partial<ProviderInput>): AiProviderRecord | null =>
    repo.updateProvider(id, input)
  );
  ipcMain.handle("aiProvider:delete", (_event, id: string): boolean => repo.deleteProvider(id));
}
