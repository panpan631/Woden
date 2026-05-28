/**
 * EnvironmentCheckExecutor — Tests
 *
 * Verifies:
 * 1. environment_check succeeds
 * 2. output contains `items`
 * 3. output contains `checkedAt`
 * 4. output contains `Node.js`
 * 5. No subprocess APIs (child_process, execFile, spawn, execSync) are used
 *    in the source file under test.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

import { EnvironmentCheckExecutor } from "../main/runtime/executors/environmentCheckExecutor";
import type { RuntimePlan } from "../main/runtime/types/runtimeTypes";

const EXECUTOR_SOURCE = path.resolve(
  __dirname,
  "..",
  "main/runtime/executors/environmentCheckExecutor.ts",
);

const plan: RuntimePlan = {
  runtimePattern: "environment_check",
  permissions: [],
};

// ── Output shape tests ──────────────────────────────────────────────────────

describe("EnvironmentCheckExecutor", () => {
  it("environment_check succeeds", async () => {
    const executor = new EnvironmentCheckExecutor();
    const result = await executor.execute(plan);

    expect(result.success).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("output contains items", async () => {
    const executor = new EnvironmentCheckExecutor();
    const result = await executor.execute(plan);

    expect(result.output).toBeDefined();
    expect(Array.isArray(result.output!.items)).toBe(true);
  });

  it("output contains checkedAt", async () => {
    const executor = new EnvironmentCheckExecutor();
    const result = await executor.execute(plan);

    expect(result.output).toBeDefined();
    expect(typeof result.output!.checkedAt).toBe("string");
    expect(() => new Date(result.output!.checkedAt)).not.toThrow();
  });

  it("output contains Node.js", async () => {
    const executor = new EnvironmentCheckExecutor();
    const result = await executor.execute(plan);

    expect(result.output).toBeDefined();
    const nodeItem = result.output!.items.find(
      (i: { tool: string }) => i.tool === "Node.js",
    );
    expect(nodeItem).toBeDefined();
    expect(nodeItem.status).toBe("installed");
    expect(nodeItem.version).toBe(process.version);
    expect(nodeItem.note).toBe("Current Woden runtime process");
  });

  it("output contains summary, platform, arch, cpuCount", async () => {
    const executor = new EnvironmentCheckExecutor();
    const result = await executor.execute(plan);

    expect(result.output!.summary).toBe(
      "1/1 tools available in Controlled Runtime v0",
    );
    expect(result.output!.platform).toBe(process.platform);
    expect(result.output!.arch).toBe(process.arch);
    expect(result.output!.cpuCount).toBeGreaterThan(0);
  });

  it("logs match expected messages", async () => {
    const executor = new EnvironmentCheckExecutor();
    const result = await executor.execute(plan);

    expect(result.logs).toEqual([
      "Controlled Runtime execution started.",
      "Environment check completed without subprocess probing.",
    ]);
  });
});

// ── Subprocess API check (static source analysis) ───────────────────────────

describe("Subprocess API audit (static analysis)", () => {
  const forbiddenApis = ["child_process", "execFile", "spawn", "execSync"];

  for (const api of forbiddenApis) {
    it(`source does NOT contain '${api}'`, () => {
      const source = fs.readFileSync(EXECUTOR_SOURCE, "utf-8");
      expect(source).not.toContain(api);
    });
  }
});