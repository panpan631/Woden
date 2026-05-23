import pmThinkingHub from "./pmThinkingHub";
import type { HubSkillDefinition } from "../types";

/**
 * All built-in Skills registered in the Skill Hub.
 * Add new built-ins here to make them available system-wide.
 *
 * To add a new official skill:
 *   1. Create a new file in shared/skills/builtins/ (e.g. mySkillHub.ts)
 *   2. Export a HubSkillDefinition as default
 *   3. Import and add it to the builtInSkills array below
 */
export const builtInSkills: HubSkillDefinition[] = [
  pmThinkingHub,
];

export { pmThinkingHub };