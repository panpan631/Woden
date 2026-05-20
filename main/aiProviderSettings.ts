import type { AiSettings } from "../shared/types";
import { getAiSettings } from "./aiSettings";
import * as aiProviderRepository from "../database/aiProviderRepository";

export async function getActiveAiSettings(userDataPath: string): Promise<AiSettings> {
  const active = aiProviderRepository.getActiveProvider();
  if (active?.apiKey.trim()) {
    return {
      apiKey: active.apiKey,
      baseUrl: active.baseUrl,
      model: active.model,
    };
  }
  const legacy = await getAiSettings(userDataPath);
  if (active) {
    return {
      apiKey: legacy.apiKey || active.apiKey,
      baseUrl: active.baseUrl || legacy.baseUrl,
      model: active.model || legacy.model,
    };
  }
  return legacy;
}
