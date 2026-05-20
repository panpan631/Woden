import type { AiSettings } from "../shared/types";
import { getAiSettings } from "./aiSettings";
import * as aiProviderRepository from "../database/aiProviderRepository";

export interface ActiveAiSettings extends AiSettings {
  /** The provider kind (e.g. "deepseek", "openai", "anthropic") for adapter selection. */
  provider: string;
}

export async function getActiveAiSettings(userDataPath: string): Promise<ActiveAiSettings> {
  const active = aiProviderRepository.getActiveProvider();
  const providerKind = active?.provider ?? "deepseek";
  if (active?.apiKey.trim()) {
    return {
      apiKey: active.apiKey,
      baseUrl: active.baseUrl,
      model: active.model,
      provider: providerKind,
    };
  }
  const legacy = await getAiSettings(userDataPath);
  if (active) {
    return {
      apiKey: legacy.apiKey || active.apiKey,
      baseUrl: active.baseUrl || legacy.baseUrl,
      model: active.model || legacy.model,
      provider: providerKind,
    };
  }
  return { ...legacy, provider: "deepseek" };
}