import os from "node:os";

import type { RuntimeExecutor } from "../types/runtimeExecutor";
import type {
  RuntimeExecutionResult,
  RuntimePlan,
} from "../types/runtimeTypes";

export class EnvironmentCheckExecutor implements RuntimeExecutor {
  async execute(
    _plan: RuntimePlan,
  ): Promise<RuntimeExecutionResult> {
    return {
      success: true,
      output: {
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
        cpuCount: os.cpus().length,
      },
      logs: [
        "Controlled Runtime execution started.",
        "Environment check completed.",
      ],
    };
  }
}