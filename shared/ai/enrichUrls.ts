/**
 * Pure URL enrichment — classifies known services from a URL's hostname.
 * No network calls; no Node.js dependencies; safe in both main and renderer.
 */

export interface UrlInfo {
  /** Human-readable service name, e.g. "GitHub" */
  service: string;
  /** Short category label in Chinese, e.g. "代码仓库" */
  category: string;
  /** One-line description in Chinese */
  description: string;
}

// Hostname → service metadata.  Both "www.X.com" and "X.com" entries are listed
// where relevant so the lookup works regardless of whether "www." is present.
const KNOWN: Record<string, UrlInfo> = {
  // ── Code hosting ──────────────────────────────────────────────────────────
  "github.com":      { service: "GitHub",         category: "代码仓库", description: "全球最大代码托管与协作平台" },
  "www.github.com":  { service: "GitHub",         category: "代码仓库", description: "全球最大代码托管与协作平台" },
  "gitlab.com":      { service: "GitLab",         category: "代码仓库", description: "代码版本管理与 CI/CD 平台" },
  "gitee.com":       { service: "Gitee（码云）",  category: "代码仓库", description: "国内代码托管平台" },
  "bitbucket.org":   { service: "Bitbucket",      category: "代码仓库", description: "Atlassian 代码托管平台" },

  // ── AI platforms ─────────────────────────────────────────────────────────
  "chat.deepseek.com":      { service: "DeepSeek Chat",     category: "AI 对话",  description: "DeepSeek AI 对话网页端" },
  "platform.deepseek.com":  { service: "DeepSeek 开放平台", category: "AI 平台",  description: "DeepSeek API 密钥与用量管理" },
  "api.deepseek.com":       { service: "DeepSeek API",      category: "AI 接口",  description: "DeepSeek API 服务端点" },
  "openai.com":             { service: "OpenAI",            category: "AI 平台",  description: "OpenAI API 与产品平台" },
  "claude.ai":              { service: "Claude",            category: "AI 对话",  description: "Anthropic Claude AI 对话平台" },
  "www.perplexity.ai":      { service: "Perplexity",        category: "AI 搜索",  description: "AI 驱动的搜索引擎" },
  "perplexity.ai":          { service: "Perplexity",        category: "AI 搜索",  description: "AI 驱动的搜索引擎" },

  // ── Cloud / deployment ────────────────────────────────────────────────────
  "vercel.com":             { service: "Vercel",            category: "云部署",   description: "前端应用部署与托管平台" },
  "app.vercel.com":         { service: "Vercel 控制台",     category: "云部署",   description: "Vercel 项目管理控制台" },
  "netlify.com":            { service: "Netlify",           category: "云部署",   description: "静态网站与 Serverless 部署平台" },
  "app.netlify.com":        { service: "Netlify 控制台",    category: "云部署",   description: "Netlify 项目管理控制台" },
  "render.com":             { service: "Render",            category: "云部署",   description: "全栈应用云托管平台" },
  "railway.app":            { service: "Railway",           category: "云部署",   description: "开发者友好的云部署平台" },

  // ── Package management ────────────────────────────────────────────────────
  "npmjs.com":              { service: "npm",               category: "包管理",   description: "Node.js 包管理与发布平台" },
  "www.npmjs.com":          { service: "npm",               category: "包管理",   description: "Node.js 包管理与发布平台" },
  "pypi.org":               { service: "PyPI",              category: "包管理",   description: "Python 包管理与发布平台" },

  // ── Project management ────────────────────────────────────────────────────
  "linear.app":             { service: "Linear",            category: "项目管理", description: "软件开发项目与问题管理工具" },
  "trello.com":             { service: "Trello",            category: "项目管理", description: "看板式任务管理工具" },
  "www.notion.so":          { service: "Notion",            category: "笔记/知识库", description: "一体化笔记与知识管理工具" },
  "notion.so":              { service: "Notion",            category: "笔记/知识库", description: "一体化笔记与知识管理工具" },

  // ── Design ───────────────────────────────────────────────────────────────
  "figma.com":              { service: "Figma",             category: "UI 设计",  description: "协作 UI/UX 设计工具" },
  "www.figma.com":          { service: "Figma",             category: "UI 设计",  description: "协作 UI/UX 设计工具" },

  // ── Docs & wikis ──────────────────────────────────────────────────────────
  "docs.google.com":        { service: "Google Docs",       category: "在线文档", description: "Google 在线文档协作工具" },
  "drive.google.com":       { service: "Google Drive",      category: "云存储",   description: "Google 云端文件存储" },
  "confluence.atlassian.com": { service: "Confluence",      category: "团队知识库", description: "Atlassian 团队文档与知识库" },

  // ── Communication ─────────────────────────────────────────────────────────
  "slack.com":              { service: "Slack",             category: "团队沟通", description: "团队即时通讯与协作工具" },
  "app.slack.com":          { service: "Slack",             category: "团队沟通", description: "团队即时通讯与协作工具" },
  "discord.com":            { service: "Discord",           category: "社区/沟通", description: "社区与团队语音/文字通讯平台" },

  // ── Q&A / community ───────────────────────────────────────────────────────
  "stackoverflow.com":      { service: "Stack Overflow",    category: "技术问答", description: "程序员技术问答社区" },
  "news.ycombinator.com":   { service: "Hacker News",       category: "技术新闻", description: "科技与创业新闻社区" },
  "zhihu.com":              { service: "知乎",              category: "知识问答", description: "中文知识问答与分享平台" },
  "www.zhihu.com":          { service: "知乎",              category: "知识问答", description: "中文知识问答与分享平台" },

  // ── Media ─────────────────────────────────────────────────────────────────
  "youtube.com":            { service: "YouTube",           category: "视频平台", description: "全球最大视频分享平台" },
  "www.youtube.com":        { service: "YouTube",           category: "视频平台", description: "全球最大视频分享平台" },
  "bilibili.com":           { service: "哔哩哔哩",          category: "视频平台", description: "中文视频平台" },
  "www.bilibili.com":       { service: "哔哩哔哩",          category: "视频平台", description: "中文视频平台" },
  "music.163.com":          { service: "网易云音乐",        category: "音乐平台", description: "音乐播放与发现平台" },

  // ── Social ────────────────────────────────────────────────────────────────
  "twitter.com":            { service: "Twitter / X",       category: "社交媒体", description: "社交媒体平台" },
  "x.com":                  { service: "X（Twitter）",      category: "社交媒体", description: "社交媒体平台" },
};

/**
 * Returns metadata for a known service, or null if the URL is unrecognised.
 * Never throws — malformed URLs return null.
 */
export function classifyUrl(url: string): UrlInfo | null {
  try {
    const { hostname } = new URL(url);
    const host = hostname.toLowerCase();
    return KNOWN[host] ?? KNOWN[host.replace(/^www\./, "")] ?? null;
  } catch {
    return null;
  }
}
