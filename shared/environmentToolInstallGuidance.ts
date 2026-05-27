/**
 * environmentToolInstallGuidance — static guidance map for missing dev tools.
 *
 * This module contains ONLY deterministic data. No install logic, no package
 * manager calls, no shell commands. Renderer uses this to display install
 * guidance for missing tools. Main process owns all actual environment checks.
 *
 * Authority:
 *   - Data only — no side effects
 *   - Safe to import in renderer (zero execution authority)
 *   - URLs are plain copyable text; no automatic opening
 *   - No install commands, no auto-repair
 */

export interface ToolInstallGuidance {
  /** Display name (e.g. "Python") */
  name: string;
  /** What this tool is used for in Woden */
  purpose: string;
  /** Recommended install method description */
  recommendedInstall: string;
  /** Official download URL (plain text) */
  officialUrl: string;
  /** China-friendly mirror / tutorial (plain text) */
  chinaFriendly: string;
  /** Suggested post-install verification command (informational only) */
  verifyHint: string;
}

/**
 * Static guidance map — deterministic, no side effects.
 * Keys match the `tool` field in EnvironmentCheckItem.
 */
export const environmentToolInstallGuidance: Record<string, ToolInstallGuidance> = {
  Python: {
    name: "Python",
    purpose: "运行 Python 脚本类 Skill。",
    recommendedInstall: "从官网下载安装包，安装时勾选「Add Python to PATH」。",
    officialUrl: "https://www.python.org/downloads/",
    chinaFriendly: "可使用清华/阿里等 Python 镜像或中文安装教程；安装时勾选 Add Python to PATH。",
    verifyHint: "python --version",
  },
  "Node.js": {
    name: "Node.js",
    purpose: "运行部分前端与脚本工具。",
    recommendedInstall: "从官网下载 LTS 版本安装包，按默认设置安装即可。",
    officialUrl: "https://nodejs.org/",
    chinaFriendly: "可使用 npmmirror / 淘宝 Node.js 镜像或中文安装教程；推荐 LTS 版本。",
    verifyHint: "node --version",
  },
  Git: {
    name: "Git",
    purpose: "版本管理与部分开发工具检测。",
    recommendedInstall: "从官网下载 Git for Windows 安装包，按默认选项安装。",
    officialUrl: "https://git-scm.com/downloads",
    chinaFriendly: "可使用国内 Git for Windows 镜像或中文安装教程。",
    verifyHint: "git --version",
  },
  FFmpeg: {
    name: "FFmpeg",
    purpose: "音视频处理类 Skill。",
    recommendedInstall: "从官网下载 FFmpeg 包，解压后将 bin 目录添加到系统 PATH。",
    officialUrl: "https://ffmpeg.org/download.html",
    chinaFriendly: "可使用国内镜像或常见 Windows FFmpeg 整合包；安装后确保 ffmpeg 可在终端中识别。",
    verifyHint: "ffmpeg -version",
  },
};