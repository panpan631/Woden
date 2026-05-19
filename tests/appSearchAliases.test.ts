import { describe, expect, it } from "vitest";
import {
  normalise,
  fuzzyMatch,
  getAliases,
  resolveAlias,
  hasAliasMatch,
} from "../main/services/appSearchAliases";

describe("normalise", () => {
  it("lowercases and trims", () => {
    expect(normalise("  Hello World  ")).toBe("hello world");
  });

  it("collapses multiple spaces", () => {
    expect(normalise("a   b\tc")).toBe("a b c");
  });

  it("handles empty string", () => {
    expect(normalise("")).toBe("");
  });
});

describe("fuzzyMatch", () => {
  it("returns true when text contains query", () => {
    expect(fuzzyMatch("Visual Studio Code", "code")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(fuzzyMatch("Visual Studio Code", "CODE")).toBe(true);
  });

  it("returns true for empty query", () => {
    expect(fuzzyMatch("anything", "")).toBe(true);
  });

  it("returns false when query not found", () => {
    expect(fuzzyMatch("Visual Studio Code", "photoshop")).toBe(false);
  });
});

describe("getAliases", () => {
  it("returns aliases for chrome", () => {
    const aliases = getAliases("google chrome");
    expect(aliases).toContain("chrome");
    expect(aliases).toContain("谷歌");
  });

  it("returns aliases for vscode", () => {
    const aliases = getAliases("visual studio code");
    expect(aliases).toContain("vscode");
    expect(aliases).toContain("code");
  });

  it("returns aliases for solidworks", () => {
    const aliases = getAliases("solidworks");
    expect(aliases).toContain("solid");
    expect(aliases).toContain("sw");
  });

  it("returns empty array for unknown app", () => {
    expect(getAliases("madeup-app-123")).toEqual([]);
  });

  it("is case-insensitive", () => {
    const aliases = getAliases("GOOGLE CHROME");
    expect(aliases).toContain("chrome");
  });
});

describe("resolveAlias", () => {
  it("resolves 'chrome' to 'google chrome'", () => {
    const result = resolveAlias("chrome");
    expect(result).toContain("google chrome");
  });

  it("resolves 'vscode' to 'visual studio code'", () => {
    const result = resolveAlias("vscode");
    expect(result).toContain("visual studio code");
  });

  it("resolves 'solid' to 'solidworks'", () => {
    const result = resolveAlias("solid");
    expect(result).toContain("solidworks");
  });

  it("resolves 'sw' to 'solidworks'", () => {
    const result = resolveAlias("sw");
    expect(result).toContain("solidworks");
  });

  it("resolves 'code' to 'visual studio code'", () => {
    const result = resolveAlias("code");
    expect(result).toContain("visual studio code");
  });

  it("resolves 'wps' to 'wps office'", () => {
    const result = resolveAlias("wps");
    expect(result).toContain("wps office");
  });

  it("resolves '微信' to 'wechat'", () => {
    const result = resolveAlias("微信");
    expect(result).toContain("wechat");
  });

  it("returns multiple matches when query overlaps multiple aliases", () => {
    const result = resolveAlias("code");
    // 'code' matches 'visual studio code' canonical, also 'code' alias for vscode
    expect(result.length).toBeGreaterThanOrEqual(1);
  });

  it("returns empty array for unknown query", () => {
    expect(resolveAlias("zzzznonexistent")).toEqual([]);
  });

  it("is case-insensitive", () => {
    const result = resolveAlias("CHROME");
    expect(result).toContain("google chrome");
  });
});

describe("hasAliasMatch", () => {
  it("returns true for known alias keywords", () => {
    expect(hasAliasMatch("chrome")).toBe(true);
    expect(hasAliasMatch("vscode")).toBe(true);
    expect(hasAliasMatch("wechat")).toBe(true);
    expect(hasAliasMatch("微信")).toBe(true);
    expect(hasAliasMatch("wps")).toBe(true);
  });

  it("returns false for unknown query", () => {
    expect(hasAliasMatch("zzzznonexistent")).toBe(false);
  });
});
