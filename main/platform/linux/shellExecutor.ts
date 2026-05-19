/**
 * Linux-specific shell executor.
 * Uses /bin/bash for shell execution and xdg-open for opening files/URLs.
 */

import { execFile, spawn } from "node:child_process";

export class LinuxShellExecutor {
  async execute(command: string, cwd?: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve, reject) => {
      const child = execFile(
        "/bin/bash",
        ["-c", command],
        { cwd, maxBuffer: 10 * 1024 * 1024 },
        (err, stdout, stderr) => {
          if (err && (err as NodeJS.ErrnoException).code === "ENOENT") {
            reject(new Error(`命令未找到: ${command}`));
            return;
          }
          resolve({ stdout, stderr, exitCode: err ? 1 : 0 });
        }
      );

      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("命令执行超时 (30s)"));
      }, 30_000);

      child.on("close", () => clearTimeout(timer));
      child.on("error", () => clearTimeout(timer));
    });
  }

  async open(target: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn("xdg-open", [target], {
        detached: true,
        stdio: "ignore",
      });
      child.on("error", reject);
      child.unref();
      setTimeout(resolve, 500);
    });
  }
}
