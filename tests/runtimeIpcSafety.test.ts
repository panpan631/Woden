import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf-8");
}

describe("Runtime IPC Safety v0", () => {
  it("registers controlled runtime IPC channel", () => {
    const source = read("main/ipc/runtimeHandlers.ts");

    expect(source).toContain("runtime:executeControlledRuntime");
    expect(source).toContain("buildRuntimePlan");
    expect(source).toContain("executeRuntimePlan");
  });

  it("runtime IPC handler does not import child_process", () => {
    const source = read("main/ipc/runtimeHandlers.ts");

    expect(source).not.toContain("child_process");
    expect(source).not.toContain("execFile");
    expect(source).not.toContain("spawn");
    expect(source).not.toContain("execSync");
  });

  it("preload exposes controlled runtime API", () => {
    const source = read("preload/index.ts");

    expect(source).toContain("executeControlledRuntime");
    expect(source).toContain("runtime:executeControlledRuntime");
  });

  it("shared types expose controlled runtime API", () => {
    const source = read("shared/types.ts");

    expect(source).toContain("executeControlledRuntime");
    expect(source).toContain("official runtimePattern executors");
  });
});