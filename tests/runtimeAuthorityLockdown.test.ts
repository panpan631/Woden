import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf-8");
}

describe("Runtime Authority Lockdown v0", () => {
  it("disables legacy skill script execution in main IPC handler", () => {
    const source = read("main/ipc/skillExecutionHandlers.ts");

    expect(source).toContain("Legacy script execution is disabled");
    expect(source).toContain("Use official runtimePattern executors only");
  });

  it("disables Python dependency installation in main IPC handler", () => {
    const source = read("main/ipc/skillExecutionHandlers.ts");

    expect(source).toContain("Python dependency installation is disabled");
    expect(source).toContain("controlled permission flow");
  });

  it("keeps executeScript only as a deprecated compatibility API in preload", () => {
    const source = read("preload/index.ts");

    expect(source).toContain("Legacy disabled API");
    expect(source).toContain("Main process always rejects this call");
  });

  it("documents deprecated script APIs in shared types", () => {
    const source = read("shared/types.ts");

    expect(source).toContain("@deprecated Runtime Authority Lockdown v0");
    expect(source).toContain("Legacy script execution is disabled in main process");
  });
});