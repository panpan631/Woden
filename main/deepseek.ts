/**
 * DeepSeek AI message sender.
 *
 * @deprecated Use `getAIClient().send()` from `main/services/ai/aiClient` instead.
 * This wrapper is kept for backward compatibility and will be removed after
 * Phase 2-C-1 migrates all call sites.
 */

import { getAIClient } from "./services/ai/aiClient";
import type { AiSettings, ChatMessage } from "../shared/types";
import type { AIMessage } from "../shared/ai/types";

/**
 * Send a message to DeepSeek and get the response text.
 *
 * @deprecated Use `getAIClient().send()` via the unified AIClient API.
 * This function converts ChatMessage[] to AIMessage[] internally and
 * delegates to the DeepSeek provider registered in AIClient.
 */
export async function sendDeepSeekMessage(
  messages: ChatMessage[],
  settings: AiSettings
): Promise<string> {
  if (!settings.apiKey) {
    throw new Error("DeepSeek API Key 未配置，请在设置页面填写。");
  }

  // Convert ChatMessage[] to AIMessage[]
  const aiMessages: AIMessage[] = messages.map((m) => ({
    role: m.role === "system" ? "system" : m.role === "assistant" ? "assistant" : "user",
    content: m.content,
  }));

  const client = getAIClient();
  const response = await client.send(aiMessages, {
    apiKey: settings.apiKey,
    baseUrl: settings.baseUrl,
    model: settings.model || "deepseek-chat",
  });

  return response.content;
}
