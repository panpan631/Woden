import { describe, it, expect } from "vitest";
import {
  buildRuntimePlan,
} from "../main/runtime/runtimePlanBuilder";

describe("RuntimePlan Builder v0", () => {
  it("builds a plan for an allowed runtimePattern", () => {
    const result = buildRuntimePlan({
      runtimePattern: "environment_check",
      permissions: [],
    });

    expect(result.success).toBe(true);
    expect(result.plan?.runtimePattern).toBe("environment_check");
  });

  it("rejects missing runtimePattern", () => {
    const result = buildRuntimePlan({
      permissions: [],
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing runtimePattern");
  });

  it("rejects unknown runtimePattern", () => {
    const result = buildRuntimePlan({
      runtimePattern: "arbitrary_python",
      permissions: [],
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Runtime pattern not allowed");
  });

  it("allows safe permissions", () => {
    const result = buildRuntimePlan({
      runtimePattern: "markdown_to_word",
      permissions: [
        "read_input_file",
        "write_new_output_file",
      ],
    });

    expect(result.success).toBe(true);
    expect(result.plan?.permissions).toEqual([
      "read_input_file",
      "write_new_output_file",
    ]);
  });

  it("rejects unsafe permissions", () => {
    const result = buildRuntimePlan({
      runtimePattern: "environment_check",
      permissions: [
        "delete_file",
      ],
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Runtime permission not allowed");
  });
});