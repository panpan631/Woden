import { describe, it, expect } from "vitest";
import {
  executeRuntimePlan,
} from "../main/runtime/runtimeEngine";

describe("Controlled Runtime v0", () => {
  it("executes allowed runtime patterns", async () => {
    const result = await executeRuntimePlan({
      runtimePattern: "environment_check",
      permissions: [],
    });

    expect(result.success).toBe(true);
  });

  it("rejects unknown runtime patterns", async () => {
    const result = await executeRuntimePlan({
      runtimePattern:
        "arbitrary_python" as never,
      permissions: [],
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain(
      "Runtime pattern not allowed",
    );
  });
});