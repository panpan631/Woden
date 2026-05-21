/**
 * Skill Executor — builds prompts from Skill definitions + form values,
 * calls AIClient, and returns structured results.
 *
 * Phase Skill-Hub-v1: End-to-end skill execution pipeline.
 */

import { app } from "electron";
import { getAIClient } from "./ai/aiClient";
import { getActiveAiSettings } from "../aiProviderSettings";
import type { HubSkillDefinition, SkillExecuteResult } from "../../shared/skills/types";

/**
 * Build the final prompt by substituting form values into the template.
 * Supports `{{variable}}` and `{{#variable}}...{{/variable}}` conditional blocks.
 */
function fillPromptTemplate(
  template: string,
  values: Record<string, string>,
): string {
  let result = template;

  // Handle conditional blocks first: {{#key}}...{{/key}}
  result = result.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_match, key, block) => {
    const value = values[key];
    return value && value.trim() ? block.replace(/\{\{(\w+)\}\}/g, (_m: string, k: string) => values[k] ?? `{{${k}}}`) : "";
  });

  // Replace simple placeholders
  result = result.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    return values[key] ?? `{{${key}}}`;
  });

  return result;
}

/**
 * Execute a Skill by its definition, using form values to fill the prompt template,
 * calling the AI Client, and returning a structured result.
 *
 * Phase Vault-Skill: accepts optional vaultContext to prepend before the user prompt.
 */
export async function executeSkill(
  skill: HubSkillDefinition,
  formValues: Record<string, string>,
  vaultContext?: string,
): Promise<SkillExecuteResult> {
  const client = getAIClient();

  const template = typeof skill.promptTemplate === "string"
    ? skill.promptTemplate
    : skill.promptTemplate?.default ?? "";

  if (!template) {
    return {
      content: "",
      error: `Skill "${skill.name}" has no prompt template configured.`,
    };
  }

  let userMessage = fillPromptTemplate(template, formValues);

  // Prepend vault context if provided
  if (vaultContext) {
    userMessage = vaultContext + "\n\n" + userMessage;
  }

  try {
    const settings = await getActiveAiSettings(app.getPath("userData"));
    if (!settings.apiKey.trim()) {
      return {
        content: "",
        error: "请先在设置中配置 AI API Key",
      };
    }

    const response = await client.ask(userMessage, {
      apiKey: settings.apiKey,
      baseUrl: settings.baseUrl,
      model: settings.model || "deepseek-chat",
      temperature: 0.7,
      maxTokens: 4096,
    });

    return {
      content: response.content,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: "",
      error: `AI call failed: ${message}`,
    };
  }
}

export { fillPromptTemplate };