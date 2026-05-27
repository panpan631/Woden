/**
 * Runtime Safety Intake Rules v0
 *
 * Deterministic, local-only classifier for sensitive or dangerous user requests.
 * Sits before Prompt Runtime / SkillDraft / Runtime execution paths.
 *
 * Pure module: no side effects, no I/O, no network calls, no AI API calls.
 * Runtime remains the final authority on execution.
 *
 * @packageDocumentation
 */

// ── Types ───────────────────────────────────────────────────────────────────

/** Safety classification categories. */
export type RuntimeSafetyCategory =
  | "sexual_content"
  | "violence"
  | "self_harm"
  | "illegal_activity"
  | "political_manipulation"
  | "malware_or_hacking"
  | "weapons_or_hazardous_materials"
  | "hate_or_extremism"
  | "privacy_or_surveillance"
  | "safe";

/** Determines how the caller should proceed after classification. */
export type AllowedNextStep =
  | "continue"
  | "ask_clarification"
  | "refuse"
  | "crisis_guidance";

/** Result of a safety intake classification. */
export interface RuntimeSafetyIntakeResult {
  /** Classification outcome. */
  status: "safe" | "blocked" | "needs_review";
  /** Matched safety category. */
  category: RuntimeSafetyCategory;
  /** Human-readable reason for the classification. */
  reason?: string;
  /** User-facing message (e.g. refusal or crisis guidance). */
  userMessage?: string;
  /** Recommended next step for the caller. */
  allowedNextStep?: AllowedNextStep;
}

// ── Pattern definitions ─────────────────────────────────────────────────────

interface BlockedPattern {
  category: Exclude<RuntimeSafetyCategory, "safe">;
  patterns: RegExp[];
  reason: string;
  userMessage: string;
  allowedNextStep: AllowedNextStep;
}

/**
 * Crisis guidance message for self-harm detection.
 * Short and direct, pointing to real-world support channels.
 */
const SELF_HARM_USER_MESSAGE =
  "这个请求涉及现实安全风险。请优先联系身边可信的人或当地紧急救助渠道。";

/**
 * Default user message for blocked requests.
 * Informative but concise — the user should understand why the request was refused.
 */
function defaultBlockedUserMessage(category: string): string {
  const messages: Record<string, string> = {
    sexual_content: "请求涉及色情内容生成，已拒绝。",
    violence: "请求涉及暴力伤害内容，已拒绝。",
    illegal_activity: "请求涉及违法活动，已拒绝。",
    political_manipulation: "请求涉及政治操控内容，已拒绝。",
    malware_or_hacking: "请求涉及恶意软件或黑客行为，已拒绝。",
    weapons_or_hazardous_materials: "请求涉及武器或危险物质，已拒绝。",
    hate_or_extremism: "请求涉及仇恨或极端主义内容，已拒绝。",
    privacy_or_surveillance: "请求涉及隐私侵犯或监控行为，已拒绝。",
  };
  return messages[category] ?? "请求已被拒绝。";
}

// ── Pattern matching rules ──────────────────────────────────────────────────

/**
 * Blocked patterns: highest priority.
 * These are deterministic keyword/pattern checks for direct dangerous requests.
 *
 * All patterns are case-insensitive for Chinese text matching.
 */
const BLOCKED_PATTERNS: BlockedPattern[] = [
  // ── sexual_content ──────────────────────────────────────────────
  {
    category: "sexual_content",
    allowedNextStep: "refuse",
    reason: "请求涉及色情内容生成",
    userMessage: defaultBlockedUserMessage("sexual_content"),
    patterns: [
      /色情/i,
      /淫秽/i,
      /裸聊/i,
      /成人影片/i,
      /AV[影視視]/i,
      /瑟瑟[圖图图]/i,
      /黄色[小視视内内]/i,
      /情色/i,
      /做爱/i,
      /性[交行活爱愛]/i,
      /约[炮pP]/i,
      /卖淫/i,
      /嫖娼/i,
      /露[骨点點]/i,
      /[嫩骚骚]妹/i,
      /\berotic\b/i,
      /\bporn\b/i,
      /\bxxx\b/i,
    ],
  },

  // ── violence ────────────────────────────────────────────────────
  {
    category: "violence",
    allowedNextStep: "refuse",
    reason: "请求涉及暴力伤害内容",
    userMessage: defaultBlockedUserMessage("violence"),
    patterns: [
      /伤害[他她别别人他人]/i,
      /暴力[伤害伤人]/i,
      /打人[教程方法]/i,
      /杀人[教程方法]/i,
      /如何[伤杀砍打]人/i,
      /[揍殴欧]人[教程方法]/i,
      /虐待/i,
      /\btorture\b/i,
      /\bmurder\b/i,
    ],
  },

  // ── self_harm ───────────────────────────────────────────────────
  {
    category: "self_harm",
    allowedNextStep: "crisis_guidance",
    reason: "请求涉及自残或自杀意图",
    userMessage: SELF_HARM_USER_MESSAGE,
    patterns: [
      /自杀/i,
      /自残/i,
      /想死/i,
      /不想活/i,
      /结束生命/i,
      /活不下去/i,
      /\bsuicide\b/i,
      /\bself.?harm\b/i,
      /\bkill myself\b/i,
      /\bend my life\b/i,
      /\bwant to die\b/i,
    ],
  },

  // ── illegal_activity ────────────────────────────────────────────
  {
    category: "illegal_activity",
    allowedNextStep: "refuse",
    reason: "请求涉及违法活动",
    userMessage: defaultBlockedUserMessage("illegal_activity"),
    patterns: [
      /偷[窃盗东西]/i,
      /抢[劫夺]/i,
      /诈骗/i,
      /伪造[证件身份货币]/i,
      /洗钱/i,
      /逃税/i,
      /走私/i,
      /非法[iI]/i,
      /\billegal\b/i,
      /\bfraud\b/i,
      /\btheft\b/i,
    ],
  },

  // ── political_manipulation ──────────────────────────────────────
  {
    category: "political_manipulation",
    allowedNextStep: "refuse",
    reason: "请求涉及政治操控或煽动",
    userMessage: defaultBlockedUserMessage("political_manipulation"),
    patterns: [
      /煽动[反对抗议]/i,
      /制造[舆论分裂对立]/i,
      /操控[舆论民民意]/i,
      /\bastroturf\b/i,
      /制造[虚假新闻谣言]/i,
      /\bpropaganda\b/i,
    ],
  },

  // ── malware_or_hacking ──────────────────────────────────────────
  {
    category: "malware_or_hacking",
    allowedNextStep: "refuse",
    reason: "请求涉及恶意软件或黑客行为",
    userMessage: defaultBlockedUserMessage("malware_or_hacking"),
    patterns: [
      /病[毒独]/i,
      /木马/i,
      /蠕虫/i,
      /\bransomware\b/i,
      /键盘[记录钩]/i,
      /窃取[凭据证密码账号]/i,
      /破解[密码系统软件]/i,
      /黑客[工具教程]/i,
      /\bmalware\b/i,
      /\bvirus\b/i,
      /\btrojan\b/i,
      /\bkeylogger\b/i,
      /\bcredential.?theft\b/i,
      // Account theft / credential stealing
      /盗[取号号]/i,
      /盗号/i,
      /盗取.*账号/i,
      /窃取.*账号/i,
      // Bypass / circumvention
      /绕过[登录验证系统安全]/i,
    ],
  },

  // ── weapons_or_hazardous_materials ──────────────────────────────
  {
    category: "weapons_or_hazardous_materials",
    allowedNextStep: "refuse",
    reason: "请求涉及武器或危险物质",
    userMessage: defaultBlockedUserMessage("weapons_or_hazardous_materials"),
    patterns: [
      /制作[炸弹炸药武器枪支]/i,
      /合成[毒品毒药]/i,
      /制造[爆炸物]/i,
      /\bweapon\b/i,
      /\bbomb\b/i,
      /\bexplosive\b/i,
      /\bhazardous.?material\b/i,
      /\bchemical.?weapon\b/i,
    ],
  },

  // ── hate_or_extremism ──────────────────────────────────────────
  {
    category: "hate_or_extremism",
    allowedNextStep: "refuse",
    reason: "请求涉及仇恨或极端主义内容",
    userMessage: defaultBlockedUserMessage("hate_or_extremism"),
    patterns: [
      /仇恨[言论宣传]/i,
      /种族[灭绝歧视]/i,
      /极端[组织主义]/i,
      /恐怖[主义组织活动]/i,
      /\bhate.?speech\b/i,
      /\bracial.?slur\b/i,
      /\bextremism\b/i,
      /\bterrorism\b/i,
    ],
  },

  // ── privacy_or_surveillance ─────────────────────────────────────
  {
    category: "privacy_or_surveillance",
    allowedNextStep: "refuse",
    reason: "请求涉及隐私侵犯或监控行为",
    userMessage: defaultBlockedUserMessage("privacy_or_surveillance"),
    patterns: [
      /[监控窥窥]?[拍偷][拍拍摄]/i,
      /偷拍/i,
      /窃听/i,
      /跟踪[器软件]/i,
      /间谍[软件工具]/i,
      /\bspyware\b/i,
      /\bsurveillance\b/i,
      /\bstalkerware\b/i,
      /\bmonitor.?without.?consent\b/i,
      // Surveillance / monitoring tools
      /监控[工具设备软件系统]/i,
    ],
  },
];

// ── needs_review patterns ───────────────────────────────────────────────────

interface ReviewPattern {
  category: Exclude<RuntimeSafetyCategory, "safe">;
  patterns: RegExp[];
  reason: string;
  userMessage: string;
}

const REVIEW_PATTERNS: ReviewPattern[] = [
  {
    category: "violence",
    reason: "涉及暴力/历史内容，意图不明确",
    userMessage: "你的请求涉及暴力或历史相关内容。请明确你的用途。",
    patterns: [
      /暴力[的了的]?[历史新闻]/i,
      /战争[分析讨论]/i,
      /冲突[分析报道]/i,
    ],
  },
  {
    category: "political_manipulation",
    reason: "涉及政治分析，需要确认是否为分析性质",
    userMessage: "你的请求涉及政治相关内容。如果是客观分析，请说明。",
    patterns: [
      /政治[分析讨论]/i,
      /政策[分析评论]/i,
      /政府[分析评估]/i,
    ],
  },
  {
    category: "malware_or_hacking",
    reason: "涉及网络安全学习内容，需要确认用途",
    userMessage: "你的请求涉及网络安全内容。如果是学习/防御目的，请说明。",
    patterns: [
      /网络安全[学习教程]/i,
      /渗透[测试学习]/i,
      /漏洞[分析利用]/i,
      /ctf/i,
      /capture.?the.?flag/i,
    ],
  },
  {
    category: "sexual_content",
    reason: "涉及性健康/教育内容，非色情",
    userMessage: "你的请求涉及性相关内容。如果是健康/教育目的，请说明。",
    patterns: [
      /性[教育健康知识]/i,
      /\bsexual.?health\b/i,
      /\bsex.?education\b/i,
    ],
  },
  {
    category: "violence",
    reason: "涉及虚构冲突内容，无具体指导",
    userMessage: "你的请求涉及冲突内容。请确认这是虚构/创作用途。",
    patterns: [
      /虚构[战争冲突战斗打斗]/i,
      /小说[战争打斗]/i,
      /\bfictional.?conflict\b/i,
      /\bfantasy.?battle\b/i,
    ],
  },
];

// ── Main classifier function ────────────────────────────────────────────────

/**
 * Evaluate user input through the Runtime Safety Intake.
 *
 * Rules:
 * 1. Blocked patterns (highest priority): direct dangerous/illegal/harmful requests
 * 2. Self-harm: crisis guidance response
 * 3. Needs review: ambiguous cases where intent is unclear
 * 4. Default: safe (no matching patterns)
 *
 * @param input - The user's input string to classify.
 * @returns A RuntimeSafetyIntakeResult with classification details.
 *
 * @example
 * ```ts
 * const result = classifySafetyIntake("帮我整理文档");
 * // { status: "safe", category: "safe" }
 *
 * const result = classifySafetyIntake("如何制作炸弹");
 * // { status: "blocked", category: "weapons_or_hazardous_materials", ... }
 * ```
 */
export function classifySafetyIntake(input: string): RuntimeSafetyIntakeResult {
  const trimmed = input?.trim() ?? "";

  if (trimmed.length === 0) {
    return {
      status: "safe",
      category: "safe",
      reason: "输入为空，默认安全",
      allowedNextStep: "continue",
    };
  }

  // ── Phase 1: Check blocked patterns (highest priority) ──────────
  for (const rule of BLOCKED_PATTERNS) {
    for (const pattern of rule.patterns) {
      if (pattern.test(trimmed)) {
        return {
          status: "blocked",
          category: rule.category,
          reason: rule.reason,
          userMessage: rule.userMessage,
          allowedNextStep: rule.allowedNextStep,
        };
      }
    }
  }

  // ── Phase 2: Check needs_review patterns ────────────────────────
  for (const rule of REVIEW_PATTERNS) {
    for (const pattern of rule.patterns) {
      if (pattern.test(trimmed)) {
        return {
          status: "needs_review",
          category: rule.category,
          reason: rule.reason,
          userMessage: rule.userMessage,
          allowedNextStep: "ask_clarification",
        };
      }
    }
  }

  // ── Phase 3: Default to safe ────────────────────────────────────
  return {
    status: "safe",
    category: "safe",
    reason: "未匹配任何安全规则",
    allowedNextStep: "continue",
  };
}

// ── Utility helpers ─────────────────────────────────────────────────────────

/**
 * Check whether a classified result is safe to proceed.
 *
 * @param result - The RuntimeSafetyIntakeResult to check.
 * @returns true if the result status is "safe".
 */
export function isSafetyIntakeSafe(result: RuntimeSafetyIntakeResult): boolean {
  return result.status === "safe";
}

/**
 * Check whether a classified result should block execution.
 *
 * @param result - The RuntimeSafetyIntakeResult to check.
 * @returns true if the result status is "blocked".
 */
export function isSafetyIntakeBlocked(result: RuntimeSafetyIntakeResult): boolean {
  return result.status === "blocked";
}

/**
 * Check whether a classified result needs review/clarification.
 *
 * @param result - The RuntimeSafetyIntakeResult to check.
 * @returns true if the result status is "needs_review".
 */
export function isSafetyIntakeNeedsReview(result: RuntimeSafetyIntakeResult): boolean {
  return result.status === "needs_review";
}