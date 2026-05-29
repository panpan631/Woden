/**
 * Environment Check v0 — Hub Skill Definition
 *
 * Category: Runtime 工具
 * Pattern: launcher
 *
 * Represent Runtime Tool Skill.
 * 
 * Behavior:
 *   - Check installed tools: python, node, git, ffmpeg
 *   - Output: installed / missing, version if available, readable summary
 * 
 * Authority:
 *   - checks must run in main process only
 *   - renderer only invokes safe IPC
 *   - no install
 *   - no repair
 *   - no pip/npm
 *   - no shell/freeform command
 *   - use constrained execFile or existing environment precheck pattern only
 */
import type { HubSkillDefinition } from "../types";

const environmentCheck: HubSkillDefinition = {
  id: "environment_check",
  name: "环境检测 v0",
  description: "检查系统中已安装的开发工具（Python、Node.js、Git、FFmpeg），显示版本信息并标记缺失工具",
  category: "runtime_tools",
  version: "1.0.0",
  kind: "built-in",
  icon: "monitor",
  runtimePattern: "launcher",
  runtimeExecutor: "environment_check",
  inputSchema: {
    fields: [
      {
        id: "tools",
        label: "选择要检查的工具",
        type: "select",
        required: false,
        placeholder: "全部工具（默认）",
        options: ["全部工具", "Python", "Node.js", "Git", "FFmpeg"],
      },
    ],
  },
  promptTemplate: "",
  outputSchema: {
    format: "markdown",
    sections: ["summary", "details"],
  },
};

export default environmentCheck;