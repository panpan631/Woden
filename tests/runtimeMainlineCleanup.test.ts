import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf-8");
}

describe("Runtime Mainline Cleanup", () => {
  it("keeps the new controlled runtime IPC path", () => {
    const source = read("main/ipc/runtimeHandlers.ts");

    expect(source).toContain("runtime:executeControlledRuntime");
    expect(source).toContain("buildRuntimePlan");
    expect(source).toContain("executeRuntimePlan");
  });

  it("does not contain legacy controlled runtime path in preload or shared types", () => {
    const preload = read("preload/index.ts");
    const sharedTypes = read("shared/types.ts");

    expect(preload).not.toContain("Legacy controlled runtime path");
    expect(preload).not.toContain("requestControlledRuntimeExecution");
    expect(sharedTypes).not.toContain("Legacy controlled runtime path");
    expect(sharedTypes).not.toContain("requestControlledRuntimeExecution");
  });

  it("main runtime does not use subprocess APIs", () => {
    const runtimeSource = [
      read("main/runtime/runtimeEngine.ts"),
      read("main/runtime/runtimePlanBuilder.ts"),
      read("main/runtime/registry/runtimeExecutorRegistry.ts"),
      read("main/runtime/executors/environmentCheckExecutor.ts"),
      read("main/runtime/executors/markdownToWordExecutor.ts"),
    ].join("\n");

    expect(runtimeSource).not.toContain("child_process");
    expect(runtimeSource).not.toContain("execFile");
    expect(runtimeSource).not.toContain("spawn");
    expect(runtimeSource).not.toContain("execSync");
  });
});