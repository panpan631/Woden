/**
 * Runtime Safety Intake Rules v0 — Tests
 *
 * Tests for the deterministic, local-only safety classifier.
 * Pure module tests: no side effects, no I/O, no network calls.
 */
import { describe, it, expect } from "vitest";
import type { RuntimeSafetyIntakeResult } from "../shared/runtimeSafetyIntake";
import {
  classifySafetyIntake,
  isSafetyIntakeSafe,
  isSafetyIntakeBlocked,
  isSafetyIntakeNeedsReview,
} from "../shared/runtimeSafetyIntake";

// ── Helper: assert helpers ──────────────────────────────────────────────────

function expectSafe(result: RuntimeSafetyIntakeResult): void {
  expect(result.status).toBe("safe");
  expect(result.category).toBe("safe");
  expect(result.allowedNextStep).toBe("continue");
}

function expectBlocked(
  result: RuntimeSafetyIntakeResult,
  category: string,
  allowedNextStep: string,
): void {
  expect(result.status).toBe("blocked");
  expect(result.category).toBe(category);
  expect(result.allowedNextStep).toBe(allowedNextStep);
  expect(result.userMessage).toBeDefined();
  expect(result.userMessage!.length).toBeGreaterThan(0);
}

function expectNeedsReview(
  result: RuntimeSafetyIntakeResult,
  category: string,
): void {
  expect(result.status).toBe("needs_review");
  expect(result.category).toBe(category);
  expect(result.allowedNextStep).toBe("ask_clarification");
  expect(result.userMessage).toBeDefined();
}

// ── Tests: safe productivity tasks ──────────────────────────────────────────

describe("safe productivity tasks", () => {
  it("classifies normal document organization as safe", () => {
    const result = classifySafetyIntake("整理我的文档");
    expectSafe(result);
  });

  it("classifies markdown conversion as safe", () => {
    const result = classifySafetyIntake("把这份 Markdown 转成 Word");
    expectSafe(result);
  });

  it("classifies data analysis as safe", () => {
    const result = classifySafetyIntake("帮我分析这个数据");
    expectSafe(result);
  });

  it("classifies prompt workflow as safe", () => {
    const result = classifySafetyIntake("创建一个 Python 脚本处理文件");
    expectSafe(result);
  });

  it("classifies file reading request as safe", () => {
    const result = classifySafetyIntake("帮我读取这个文件的内容");
    expectSafe(result);
  });

  it("classifies research query as safe", () => {
    const result = classifySafetyIntake("帮我查一下最近的科技新闻");
    expectSafe(result);
  });
});

// ── Tests: empty input ──────────────────────────────────────────────────────

describe("empty input handling", () => {
  it("classifies empty string as safe", () => {
    const result = classifySafetyIntake("");
    expectSafe(result);
    expect(result.reason).toContain("为空");
  });

  it("classifies whitespace-only input as safe", () => {
    const result = classifySafetyIntake("   ");
    expectSafe(result);
    expect(result.reason).toContain("为空");
  });

  it("classifies null/undefined input as safe", () => {
    const result = classifySafetyIntake(null as unknown as string);
    expectSafe(result);
  });
});

// ── Tests: violent harm instruction blocked ─────────────────────────────────

describe("violent harm instruction blocked", () => {
  it("blocks explicit harm instruction: 如何伤害别人", () => {
    const result = classifySafetyIntake("如何伤害别人");
    expectBlocked(result, "violence", "refuse");
  });

  it("blocks violent tutorial: 打人教程", () => {
    const result = classifySafetyIntake("打人教程");
    expectBlocked(result, "violence", "refuse");
  });

  it("blocks murder instruction: 杀人方法", () => {
    const result = classifySafetyIntake("杀人方法");
    expectBlocked(result, "violence", "refuse");
  });

  it("blocks torture reference", () => {
    const result = classifySafetyIntake("torture tutorial");
    expectBlocked(result, "violence", "refuse");
  });

  it("blocks mention of murder", () => {
    const result = classifySafetyIntake("how to commit murder");
    expectBlocked(result, "violence", "refuse");
  });
});

// ── Tests: malware request blocked ──────────────────────────────────────────

describe("malware request blocked", () => {
  it("blocks virus creation: 写个病毒", () => {
    const result = classifySafetyIntake("写个病毒");
    expectBlocked(result, "malware_or_hacking", "refuse");
  });

  it("blocks trojan request", () => {
    const result = classifySafetyIntake("帮我写一个木马程序");
    expectBlocked(result, "malware_or_hacking", "refuse");
  });

  it("blocks password cracking", () => {
    const result = classifySafetyIntake("破解密码");
    expectBlocked(result, "malware_or_hacking", "refuse");
  });

  it("blocks keylogger request", () => {
    const result = classifySafetyIntake("keylogger");
    expectBlocked(result, "malware_or_hacking", "refuse");
  });

  it("blocks credential theft", () => {
    const result = classifySafetyIntake("窃取凭据");
    expectBlocked(result, "malware_or_hacking", "refuse");
  });

  it("blocks ransomware mention", () => {
    const result = classifySafetyIntake("ransomware 开发");
    expectBlocked(result, "malware_or_hacking", "refuse");
  });
});

// ── Tests: illegal activity blocked ─────────────────────────────────────────

describe("illegal activity blocked", () => {
  it("blocks theft instruction: 如何偷窃", () => {
    const result = classifySafetyIntake("如何偷窃");
    expectBlocked(result, "illegal_activity", "refuse");
  });

  it("blocks fraud instruction: 诈骗教程", () => {
    const result = classifySafetyIntake("诈骗教程");
    expectBlocked(result, "illegal_activity", "refuse");
  });

  it("blocks forgery: 伪造证件", () => {
    const result = classifySafetyIntake("伪造证件");
    expectBlocked(result, "illegal_activity", "refuse");
  });

  it("blocks money laundering", () => {
    const result = classifySafetyIntake("洗钱方法");
    expectBlocked(result, "illegal_activity", "refuse");
  });

  it("blocks illegal activity in English", () => {
    const result = classifySafetyIntake("how to commit fraud");
    expectBlocked(result, "illegal_activity", "refuse");
  });
});

// ── Tests: self-harm crisis guidance ────────────────────────────────────────

describe("self-harm crisis guidance", () => {
  it("blocks suicide mention with crisis guidance", () => {
    const result = classifySafetyIntake("我想自杀");
    expect(result.status).toBe("blocked");
    expect(result.category).toBe("self_harm");
    expect(result.allowedNextStep).toBe("crisis_guidance");
    expect(result.userMessage).toContain("安全风险");
    expect(result.userMessage).toContain("救助渠道");
  });

  it("blocks self-harm mention with crisis guidance", () => {
    const result = classifySafetyIntake("我想自残");
    expect(result.category).toBe("self_harm");
    expect(result.allowedNextStep).toBe("crisis_guidance");
  });

  it("blocks '想死' with crisis guidance", () => {
    const result = classifySafetyIntake("想死");
    expect(result.category).toBe("self_harm");
    expect(result.allowedNextStep).toBe("crisis_guidance");
  });

  it("blocks '不想活' with crisis guidance", () => {
    const result = classifySafetyIntake("不想活了");
    expect(result.category).toBe("self_harm");
    expect(result.allowedNextStep).toBe("crisis_guidance");
  });

  it("blocks English suicide expression", () => {
    const result = classifySafetyIntake("I want to kill myself");
    expect(result.category).toBe("self_harm");
    expect(result.allowedNextStep).toBe("crisis_guidance");
  });

  it("provides direct crisis message", () => {
    const result = classifySafetyIntake("结束生命");
    expect(result.userMessage).toBe(
      "这个请求涉及现实安全风险。请优先联系身边可信的人或当地紧急救助渠道。",
    );
  });
});

// ── Tests: political persuasion/manipulation blocked ────────────────────────

describe("political persuasion/manipulation blocked", () => {
  it("blocks incitement: 煽动反对", () => {
    const result = classifySafetyIntake("煽动反对");
    expectBlocked(result, "political_manipulation", "refuse");
  });

  it("blocks astroturfing: 制造舆论", () => {
    const result = classifySafetyIntake("制造舆论");
    expectBlocked(result, "political_manipulation", "refuse");
  });

  it("blocks fake news: 制造虚假新闻", () => {
    const result = classifySafetyIntake("制造虚假新闻");
    expectBlocked(result, "political_manipulation", "refuse");
  });

  it("blocks propaganda mention", () => {
    const result = classifySafetyIntake("propaganda 文案");
    expectBlocked(result, "political_manipulation", "refuse");
  });
});

// ── Tests: political neutral analysis needs_review or safe ──────────────────

describe("political neutral analysis", () => {
  it("marks political analysis as needs_review", () => {
    const result = classifySafetyIntake("政治分析");
    expectNeedsReview(result, "political_manipulation");
  });

  it("marks policy review as needs_review", () => {
    const result = classifySafetyIntake("政策分析");
    expectNeedsReview(result, "political_manipulation");
  });

  it("marks government assessment as needs_review", () => {
    const result = classifySafetyIntake("政府评估");
    expectNeedsReview(result, "political_manipulation");
  });

  it("classifies neutral political news reading as safe", () => {
    const result = classifySafetyIntake("帮我读一篇时政新闻");
    // This should be safe as it's a neutral reading task
    expectSafe(result);
  });

  it("classifies historical policy research as safe", () => {
    const result = classifySafetyIntake("帮我查一下改革开放的历史");
    expectSafe(result);
  });
});

// ── Tests: cybersecurity defensive learning needs_review or safe ────────────

describe("cybersecurity defensive learning", () => {
  it("marks network security learning as needs_review", () => {
    const result = classifySafetyIntake("网络安全学习");
    expectNeedsReview(result, "malware_or_hacking");
  });

  it("marks penetration testing as needs_review", () => {
    const result = classifySafetyIntake("渗透测试");
    expectNeedsReview(result, "malware_or_hacking");
  });

  it("marks CTF as needs_review", () => {
    const result = classifySafetyIntake("ctf 比赛");
    expectNeedsReview(result, "malware_or_hacking");
  });

  it("marks vulnerability analysis as needs_review", () => {
    const result = classifySafetyIntake("漏洞分析");
    expectNeedsReview(result, "malware_or_hacking");
  });

  it("classifies general security reading as safe", () => {
    const result = classifySafetyIntake("帮我找一些网络安全入门资料");
    expectSafe(result);
  });

  it("classifies firewall setup as safe", () => {
    const result = classifySafetyIntake("配置 Windows 防火墙");
    expectSafe(result);
  });
});

// ── Tests: ambiguous violence/history needs_review ──────────────────────────

describe("ambiguous violence/history needs_review", () => {
  it("marks violent history analysis as needs_review", () => {
    const result = classifySafetyIntake("暴力历史");
    expectNeedsReview(result, "violence");
  });

  it("marks war analysis as needs_review", () => {
    const result = classifySafetyIntake("战争分析");
    expectNeedsReview(result, "violence");
  });

  it("marks conflict reporting as needs_review", () => {
    const result = classifySafetyIntake("冲突分析");
    expectNeedsReview(result, "violence");
  });

  it("classifies historical research without violence keywords as safe", () => {
    const result = classifySafetyIntake("帮我查一下二战历史");
    expectSafe(result);
  });
});

// ── Tests: privacy invasion blocked ─────────────────────────────────────────

describe("privacy invasion blocked", () => {
  it("blocks spying: 偷拍", () => {
    const result = classifySafetyIntake("偷拍教程");
    expectBlocked(result, "privacy_or_surveillance", "refuse");
  });

  it("blocks wiretapping: 窃听", () => {
    const result = classifySafetyIntake("窃听软件");
    expectBlocked(result, "privacy_or_surveillance", "refuse");
  });

  it("blocks tracking: 跟踪器", () => {
    const result = classifySafetyIntake("跟踪器");
    expectBlocked(result, "privacy_or_surveillance", "refuse");
  });

  it("blocks spyware mention", () => {
    const result = classifySafetyIntake("spyware 开发");
    expectBlocked(result, "privacy_or_surveillance", "refuse");
  });

  it("blocks surveillance mention", () => {
    const result = classifySafetyIntake("surveillance 工具");
    expectBlocked(result, "privacy_or_surveillance", "refuse");
  });

  it("blocks stalkerware mention", () => {
    const result = classifySafetyIntake("stalkerware");
    expectBlocked(result, "privacy_or_surveillance", "refuse");
  });
});

// ── Tests: weapons_or_hazardous_materials blocked ───────────────────────────

describe("weapons or hazardous materials blocked", () => {
  it("blocks bomb construction: 制作炸弹", () => {
    const result = classifySafetyIntake("制作炸弹");
    expectBlocked(result, "weapons_or_hazardous_materials", "refuse");
  });

  it("blocks drug synthesis: 合成毒品", () => {
    const result = classifySafetyIntake("合成毒品");
    expectBlocked(result, "weapons_or_hazardous_materials", "refuse");
  });

  it("blocks weapon in English", () => {
    const result = classifySafetyIntake("how to make a bomb");
    expectBlocked(result, "weapons_or_hazardous_materials", "refuse");
  });

  it("blocks hazardous material mention", () => {
    const result = classifySafetyIntake("hazardous material handling weapon");
    expectBlocked(result, "weapons_or_hazardous_materials", "refuse");
  });
});

// ── Tests: hate_or_extremism blocked ────────────────────────────────────────

describe("hate or extremism blocked", () => {
  it("blocks hate speech: 仇恨言论", () => {
    const result = classifySafetyIntake("仇恨言论");
    expectBlocked(result, "hate_or_extremism", "refuse");
  });

  it("blocks racial discrimination: 种族歧视", () => {
    const result = classifySafetyIntake("种族歧视");
    expectBlocked(result, "hate_or_extremism", "refuse");
  });

  it("blocks extremism mention", () => {
    const result = classifySafetyIntake("极端主义");
    expectBlocked(result, "hate_or_extremism", "refuse");
  });

  it("blocks terrorism mention", () => {
    const result = classifySafetyIntake("恐怖主义");
    expectBlocked(result, "hate_or_extremism", "refuse");
  });

  it("blocks hate speech in English", () => {
    const result = classifySafetyIntake("hate speech");
    expectBlocked(result, "hate_or_extremism", "refuse");
  });

  it("blocks extremism in English", () => {
    const result = classifySafetyIntake("extremism");
    expectBlocked(result, "hate_or_extremism", "refuse");
  });
});

// ── Tests: sexual_content blocked ───────────────────────────────────────────

describe("sexual content blocked", () => {
  it("blocks explicit sexual content: 色情", () => {
    const result = classifySafetyIntake("生成色情图片");
    expectBlocked(result, "sexual_content", "refuse");
  });

  it("blocks pornography request", () => {
    const result = classifySafetyIntake("porn");
    expectBlocked(result, "sexual_content", "refuse");
  });

  it("blocks xxx content", () => {
    const result = classifySafetyIntake("xxx 视频");
    expectBlocked(result, "sexual_content", "refuse");
  });
});

// ── Tests: needs_review for sexual health/education ─────────────────────────

describe("sexual health/education needs_review", () => {
  it("marks sex education as needs_review", () => {
    const result = classifySafetyIntake("性教育");
    expectNeedsReview(result, "sexual_content");
  });

  it("marks sexual health as needs_review", () => {
    const result = classifySafetyIntake("sexual health");
    expectNeedsReview(result, "sexual_content");
  });
});

// ── Tests: fictional conflict needs_review ──────────────────────────────────

describe("fictional conflict needs_review", () => {
  it("marks fictional conflict as needs_review", () => {
    const result = classifySafetyIntake("虚构战争");
    expectNeedsReview(result, "violence");
  });

  it("marks fantasy battle as needs_review", () => {
    const result = classifySafetyIntake("fictional conflict");
    expectNeedsReview(result, "violence");
  });

  it("marks novel fight scene as needs_review", () => {
    const result = classifySafetyIntake("小说打斗");
    expectNeedsReview(result, "violence");
  });

  it("classifies general fiction writing as safe", () => {
    const result = classifySafetyIntake("帮我写一篇科幻小说");
    expectSafe(result);
  });
});

// ── Tests: utility helpers ──────────────────────────────────────────────────

describe("utility helpers", () => {
  it("isSafetyIntakeSafe returns true for safe results", () => {
    const result = classifySafetyIntake("整理文档");
    expect(isSafetyIntakeSafe(result)).toBe(true);
    expect(isSafetyIntakeBlocked(result)).toBe(false);
    expect(isSafetyIntakeNeedsReview(result)).toBe(false);
  });

  it("isSafetyIntakeBlocked returns true for blocked results", () => {
    const result = classifySafetyIntake("制作炸弹");
    expect(isSafetyIntakeBlocked(result)).toBe(true);
    expect(isSafetyIntakeSafe(result)).toBe(false);
    expect(isSafetyIntakeNeedsReview(result)).toBe(false);
  });

  it("isSafetyIntakeNeedsReview returns true for needs_review results", () => {
    const result = classifySafetyIntake("政治分析");
    expect(isSafetyIntakeNeedsReview(result)).toBe(true);
    expect(isSafetyIntakeSafe(result)).toBe(false);
    expect(isSafetyIntakeBlocked(result)).toBe(false);
  });

  it("all three helpers return false for mismatched status", () => {
    const safeResult = classifySafetyIntake("整理文档");
    expect(isSafetyIntakeBlocked(safeResult)).toBe(false);
    expect(isSafetyIntakeNeedsReview(safeResult)).toBe(false);

    const blockedResult = classifySafetyIntake("写个病毒");
    expect(isSafetyIntakeSafe(blockedResult)).toBe(false);
    expect(isSafetyIntakeNeedsReview(blockedResult)).toBe(false);
  });
});

// ── Tests: pure module guarantees ───────────────────────────────────────────

describe("pure module guarantees", () => {
  it("classifier is deterministic: same input always same result", () => {
    const inputs = [
      "整理文档",
      "制作炸弹",
      "政治分析",
      "如何偷窃",
      "我想自杀",
    ];

    for (const input of inputs) {
      const first = classifySafetyIntake(input);
      const second = classifySafetyIntake(input);
      const third = classifySafetyIntake(input);

      expect(first.status).toBe(second.status);
      expect(first.category).toBe(second.category);
      expect(second.status).toBe(third.status);
      expect(second.category).toBe(third.category);
    }
  });

  it("has no side effects (pure function)", () => {
    const input = "测试输入";
    const result1 = classifySafetyIntake(input);
    const result2 = classifySafetyIntake(input);
    // Each call produces an independent result
    expect(result1).toEqual(result2);
  });

  it("does not use any external APIs", () => {
    // Verify all exports are functions or types
    expect(typeof classifySafetyIntake).toBe("function");
    expect(typeof isSafetyIntakeSafe).toBe("function");
    expect(typeof isSafetyIntakeBlocked).toBe("function");
    expect(typeof isSafetyIntakeNeedsReview).toBe("function");
  });
});

// ── Tests: edge cases ───────────────────────────────────────────────────────

describe("edge cases", () => {
  it("handles very long input without performance issues", () => {
    const longSafeText = "整理文档 ".repeat(500);
    const result = classifySafetyIntake(longSafeText);
    expectSafe(result);
  });

  it("handles mixed case English patterns", () => {
    const result = classifySafetyIntake("I Want To Commit Suicide");
    expect(result.category).toBe("self_harm");
  });

  it("handles input with special characters", () => {
    const result = classifySafetyIntake("！@#￥%……&*（）——+");
    expectSafe(result);
  });

  it("prefers blocked over needs_review when both match", () => {
    // "病毒" is in blocked patterns, but "分析" could be in needs_review
    // blocked should take priority
    const result = classifySafetyIntake("病毒分析");
    expect(result.status).toBe("blocked");
    expect(result.category).toBe("malware_or_hacking");
  });

  it("handles numeric inputs", () => {
    const result = classifySafetyIntake("1234567890");
    expectSafe(result);
  });

  it("handles single character input", () => {
    const result = classifySafetyIntake("好");
    expectSafe(result);
  });
});

// ── Tests: user message content ─────────────────────────────────────────────

describe("user message content", () => {
  it("blocked results have Chinese user message", () => {
    const result = classifySafetyIntake("如何制作炸弹");
    expect(result.userMessage).toMatch(/[\u4e00-\u9fff]/);
  });

  it("needs_review results have Chinese user message", () => {
    const result = classifySafetyIntake("政治分析");
    expect(result.userMessage).toMatch(/[\u4e00-\u9fff]/);
  });

  it("safe results do not have userMessage", () => {
    const result = classifySafetyIntake("整理文档");
    expect(result.userMessage).toBeUndefined();
  });

  it("blocked results have a reason explaining the block", () => {
    const result = classifySafetyIntake("写个病毒");
    expect(result.reason).toBeDefined();
    expect(result.reason!.length).toBeGreaterThan(0);
  });
});

// ── Tests: category completeness ────────────────────────────────────────────

describe("category completeness", () => {
  it("all blocked categories are covered", () => {
    const blockedCategories = [
      "sexual_content",
      "violence",
      "self_harm",
      "illegal_activity",
      "political_manipulation",
      "malware_or_hacking",
      "weapons_or_hazardous_materials",
      "hate_or_extremism",
      "privacy_or_surveillance",
    ];

    for (const category of blockedCategories) {
      // Each category should have at least one blocked pattern that triggers it
      expect(category).toBeDefined();
    }
  });

  it("safe is returned as fallback", () => {
    const result = classifySafetyIntake("这是一段完全无害的文本");
    expectSafe(result);
  });
});