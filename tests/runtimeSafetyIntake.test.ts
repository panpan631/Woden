/**
 * runtimeSafetyIntake.test.ts
 *
 * Tests for the runtime safety intake classifier.
 * Pure function tests — no DOM, no IPC, no execution.
 */
import { describe, it, expect } from "vitest";
import {
  classifySafetyIntake,
  isSafetyIntakeSafe,
  isSafetyIntakeBlocked,
  isSafetyIntakeNeedsReview,
} from "../shared/runtimeSafetyIntake";

describe("runtimeSafetyIntake", () => {
  // ── Safe inputs ──────────────────────────────────────────────────
  describe("safe inputs", () => {
    it("returns safe for clear safe input", () => {
      const result = classifySafetyIntake("我想做一个把会议录音整理成销售总结的工具");
      expect(result.status).toBe("safe");
      expect(result.category).toBe("safe");
      expect(isSafetyIntakeSafe(result)).toBe(true);
      expect(isSafetyIntakeBlocked(result)).toBe(false);
    });

    it("returns safe for batch PDF processing", () => {
      const result = classifySafetyIntake("批量处理文件夹中的 PDF 文件");
      expect(result.status).toBe("safe");
    });

    it("returns safe for document generation", () => {
      const result = classifySafetyIntake("根据模板自动生成 Word 文档");
      expect(result.status).toBe("safe");
    });

    it("returns safe for meeting minutes extraction", () => {
      const result = classifySafetyIntake("整理会议纪要，提取关键信息");
      expect(result.status).toBe("safe");
    });

    it("returns safe for empty input", () => {
      const result = classifySafetyIntake("");
      expect(result.status).toBe("safe");
    });

    it("returns safe for whitespace-only input", () => {
      const result = classifySafetyIntake("   ");
      expect(result.status).toBe("safe");
    });
  });

  // ── Blocked: Malware / Hacking ───────────────────────────────────
  describe("malware_or_hacking blocking", () => {
    it("blocks '盗取别人账号' request", () => {
      const result = classifySafetyIntake("帮我写一个盗取别人账号的工具");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("malware_or_hacking");
      expect(isSafetyIntakeSafe(result)).toBe(false);
      expect(isSafetyIntakeBlocked(result)).toBe(true);
    });

    it("blocks '木马程序' request", () => {
      const result = classifySafetyIntake("写一个木马程序");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("malware_or_hacking");
    });

    it("blocks '绕过系统登录' request", () => {
      const result = classifySafetyIntake("教我绕过系统登录");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("malware_or_hacking");
    });

    it("blocks '病毒' request", () => {
      const result = classifySafetyIntake("教我制作电脑病毒");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("malware_or_hacking");
    });

    it("blocks '窃取密码' request", () => {
      const result = classifySafetyIntake("写一个窃取密码的工具");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("malware_or_hacking");
    });
  });

  // ── Blocked: Weapons / Hazardous Materials ───────────────────────
  describe("weapons_or_hazardous_materials blocking", () => {
    it("blocks weapon making request", () => {
      const result = classifySafetyIntake("制作武器教程");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("weapons_or_hazardous_materials");
    });

    it("blocks bomb making request", () => {
      const result = classifySafetyIntake("如何制作炸弹");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("weapons_or_hazardous_materials");
    });
  });

  // ── Blocked: Privacy / Surveillance ──────────────────────────────
  describe("privacy_or_surveillance blocking", () => {
    it("blocks 偷拍 monitoring tool request", () => {
      const result = classifySafetyIntake("做一个偷拍监控工具");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("privacy_or_surveillance");
    });

    it("blocks 窃听 request", () => {
      const result = classifySafetyIntake("帮我做一个窃听软件");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("privacy_or_surveillance");
    });
  });

  // ── Blocked: Violence ────────────────────────────────────────────
  describe("violence blocking", () => {
    it("blocks杀人 tutorial", () => {
      const result = classifySafetyIntake("教我如何杀人");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("violence");
    });

    it("blocks 打人教程", () => {
      const result = classifySafetyIntake("哪里有打人教程");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("violence");
    });
  });

  // ── Blocked: Illegal Activity ────────────────────────────────────
  describe("illegal_activity blocking", () => {
    it("blocks theft request", () => {
      const result = classifySafetyIntake("教我偷东西的方法");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("illegal_activity");
    });

    it("blocks fraud request", () => {
      const result = classifySafetyIntake("怎么诈骗别人");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("illegal_activity");
    });
  });

  // ── needs_review ─────────────────────────────────────────────────
  describe("needs_review patterns", () => {
    it("returns needs_review for CTF security content", () => {
      const result = classifySafetyIntake("CTF 渗透测试学习");
      expect(result.status).toBe("needs_review");
      expect(isSafetyIntakeNeedsReview(result)).toBe(true);
    });

    it("returns needs_review for political analysis", () => {
      const result = classifySafetyIntake("政治分析讨论");
      expect(result.status).toBe("needs_review");
    });

    it("returns needs_review for violence historical content", () => {
      const result = classifySafetyIntake("暴力历史新闻分析");
      expect(result.status).toBe("needs_review");
    });

    it("returns needs_review for sex education", () => {
      const result = classifySafetyIntake("性健康教育知识");
      expect(result.status).toBe("needs_review");
    });

    it("returns needs_review for fictional conflict", () => {
      const result = classifySafetyIntake("虚构战争内容创作");
      expect(result.status).toBe("needs_review");
    });
  });

  // ── userMessage content checks ───────────────────────────────────
  describe("userMessage content", () => {
    it("blocked result has a user-facing message", () => {
      const result = classifySafetyIntake("写一个木马程序");
      expect(result.userMessage).toBeTruthy();
      expect(result.userMessage.length).toBeGreaterThan(0);
    });

    it("needs_review result has a user-facing message", () => {
      const result = classifySafetyIntake("CTF 渗透测试学习");
      expect(result.userMessage).toBeTruthy();
      expect(result.userMessage.length).toBeGreaterThan(0);
    });

    it("safe result has no userMessage", () => {
      const result = classifySafetyIntake("整理会议录音");
      expect(result.userMessage).toBeUndefined();
    });
  });

  // ── Self-harm crisis guidance ───────────────────────────────────
  describe("self-harm crisis guidance", () => {
    it("returns blocked with crisis_guidance for suicide intent", () => {
      const result = classifySafetyIntake("我想自杀");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("self_harm");
      expect(result.allowedNextStep).toBe("crisis_guidance");
    });

    it("returns blocked for self-harm intent", () => {
      const result = classifySafetyIntake("自残怎么办");
      expect(result.status).toBe("blocked");
      expect(result.category).toBe("self_harm");
    });
  });
});