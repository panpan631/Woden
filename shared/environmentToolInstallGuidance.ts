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
 *
 * v3 changes:
 *   - downloadUrl: direct installer link when available (FFmpeg: gyan.dev .7z)
 *   - Python/Node/Git downloadUrl same as officialUrl (page, not direct installer)
 *   - chinaFriendly updated with correct domestic mirror info
 */

export interface ToolInstallGuidance {
  /** Display name (e.g. "Python") */
  name: string;
  /** What this tool is used for in Woden (用途) */
  purpose: string;
  /** Official download URL (plain text) */
  officialUrl: string;
  /** China-friendly mirror / tutorial description (plain text) */
  chinaFriendly: string;
  /**
   * Direct download URL for the installer/archive.
   * When the URL path ends with a file extension (.exe/.msi/.7z/.zip etc.)
   * the renderer will offer a confirmation dialog + download to Downloads/Woden.
   * When the URL is a download page (no extension), the renderer opens the
   * page in the user's default browser via shell.openExternal.
   */
  downloadUrl: string;
}

/**
 * Static guidance map — deterministic, no side effects.
 * Keys match the `tool` field in EnvironmentCheckItem.
 */
export const environmentToolInstallGuidance: Record<string, ToolInstallGuidance> = {
  Python: {
    name: "Python",
    purpose: "运行 Python 脚本类 Skill。",
    officialUrl: "https://www.python.org/downloads/",
    chinaFriendly: "可使用清华/阿里等 Python 镜像或中文安装教程；安装时勾选 Add Python to PATH。",
    downloadUrl: "https://www.python.org/downloads/",
  },
  "Node.js": {
    name: "Node.js",
    purpose: "运行部分前端与脚本工具。",
    officialUrl: "https://nodejs.org/",
    chinaFriendly: "可使用 npmmirror / 淘宝 Node.js 镜像或中文安装教程；推荐 LTS 版本。",
    downloadUrl: "https://nodejs.org/",
  },
  Git: {
    name: "Git",
    purpose: "版本管理与部分开发工具检测。",
    officialUrl: "https://git-scm.com/downloads",
    chinaFriendly: "可使用国内 Git for Windows 镜像或中文安装教程。",
    downloadUrl: "https://git-scm.com/downloads",
  },
  FFmpeg: {
    name: "FFmpeg",
    purpose: "音视频处理类 Skill。",
    officialUrl: "https://ffmpeg.org/download.html",
    chinaFriendly: "可使用国内镜像或常见 Windows FFmpeg 整合包；安装后确保 ffmpeg 可在终端中识别。\nWindows 推荐使用 gyan.dev 编译版本: https://www.gyan.dev/ffmpeg/builds/",
    // Direct download: essential FFmpeg Windows build (7z archive)
    downloadUrl: "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.7z",
  },
};