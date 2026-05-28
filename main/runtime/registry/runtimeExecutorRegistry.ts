import { EnvironmentCheckExecutor } from "../executors/environmentCheckExecutor";
import { MarkdownToWordExecutor } from "../executors/markdownToWordExecutor";

import type { RuntimeExecutor } from "../types/runtimeExecutor";
import type { RuntimePattern } from "../types/runtimeTypes";

const registry: Record<RuntimePattern, RuntimeExecutor> = {
  environment_check: new EnvironmentCheckExecutor(),
  markdown_to_word: new MarkdownToWordExecutor(),
};

export function getRuntimeExecutor(
  pattern: RuntimePattern,
): RuntimeExecutor {
  return registry[pattern];
}

export function isRuntimePatternAllowed(
  pattern: string,
): pattern is RuntimePattern {
  return pattern in registry;
}