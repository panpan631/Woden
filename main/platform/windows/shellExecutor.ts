/**
 * Windows-specific shell executor.
 * Uses cmd.exe for shell execution and start for opening files/URLs.
 */

import { execFile, spawn } from "node:child_process";

export class WindowsShellExecutor {
  async execute(command: string, cwd?: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve, reject) => {
      const child = execFile(
        "cmd.exe",
        ["/c", command],
        { cwd, windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
        (err, stdout, stderr) => {
          if (err && (err as NodeJS.ErrnoException).code === "ENOENT") {
            reject(new Error(`命令未找到: ${command}`));
            return;
          }
          resolve({
            stdout,
            stderr,
            exitCode: err ? (err as NodeJS.ErrnoException).code ? 1 : 0 : 0,
          });
        }
      );

      // Timeout after 30 seconds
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
      // Use "start" to open with default handler
      const child = spawn("cmd.exe", ["/c", "start", "", target], {
        windowsHide: true,
        detached: true,
        stdio: "ignore",
      });
      child.on("error", reject);
      child.unref();
      // Give it a moment to launch
      setTimeout(resolve, 500);
    });
  }
}
