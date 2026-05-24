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
  // Test skill (added for script execution verification)
  {
    id: "script_test",
    name: "Python Script Test",
    description: "Input requirements, AI generates Python script and executes",
    category: "Tools",
    version: "1.0.0",
    kind: "built-in",
    icon: "terminal",
    inputSchema: {
      fields: [
        {
          id: "task",
          label: "What do you want to do",
          type: "textarea",
          required: true,
          placeholder: "e.g. List all files in current folder"
        }
      ]
    },
    promptTemplate: 'You are a Python script generation assistant.\nUser requirement: {{task}}\n\nPlease generate a directly runnable Python script.\nRequirements:\n1. Script should be simple and safe\n2. Wrap in a python code block\n3. No dangerous operations\n4. Print results after execution',
    outputSchema: {
      format: "markdown"
    }
  },
];

export { pmThinkingHub };
