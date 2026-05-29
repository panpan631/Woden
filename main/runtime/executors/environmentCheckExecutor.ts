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
    console.log(
      "[EnvironmentCheckExecutor.execute]",
      JSON.stringify(_plan, null, 2)
    );
    return {
      success: true,
      output: {
        items: [
          {
            tool: "Node.js",
            command: "node",
            status: "installed",
            version: process.version,
            note: "Current Woden runtime process",
          },
        ],
        summary: "1/1 tools available in Controlled Runtime v0",
        checkedAt: new Date().toISOString(),
        platform: process.platform,
        arch: process.arch,
        cpuCount: os.cpus().length,
      },
      logs: [
        "Controlled Runtime execution started.",
        "Environment check completed without subprocess probing.",
      ],
    };
  }
}