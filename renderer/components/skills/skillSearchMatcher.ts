import type { SkillDefinition } from "../../../shared/skills/types";
import {
  buildSkillSearchDocument,
  expandSearchQuery,
  normalizeSearchText,
} from "./skillSearchNormalizer";

function damerauLevenshtein(a: string, b: string): number {
  const aLen = a.length;
  const bLen = b.length;
  const dp = Array.from({ length: aLen + 1 }, () => Array<number>(bLen + 1).fill(0));

  for (let i = 0; i <= aLen; i += 1) dp[i][0] = i;
  for (let j = 0; j <= bLen; j += 1) dp[0][j] = j;

  for (let i = 1; i <= aLen; i += 1) {
    for (let j = 1; j <= bLen; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }

  return dp[aLen][bLen];
}

function tokenize(value: string): string[] {
  return normalizeSearchText(value).split(" ").filter(Boolean);
}

function fieldScore(field: string, candidate: string): number {
  if (!field || !candidate) return 0;
  if (field === candidate) return 120;
  if (field.includes(candidate)) return 90;

  const fieldTokens = tokenize(field);
  const candidateTokens = tokenize(candidate);

  for (const candidateToken of candidateTokens) {
    for (const fieldToken of fieldTokens) {
      const distance = damerauLevenshtein(candidateToken, fieldToken);
      if (distance <= 1) return 70;
      if (candidateToken.length >= 4 && distance <= 2) return 55;
    }
  }

  const compactField = field.replace(/\s+/g, "");
  const compactCandidate = candidate.replace(/\s+/g, "");
  if (compactField.includes(compactCandidate)) return 65;
  if (damerauLevenshtein(compactField, compactCandidate) <= 1) return 50;

  return 0;
}

export function scoreSkillMatch(skill: SkillDefinition, query: string): number {
  const candidates = expandSearchQuery(query);
  if (candidates.length === 0) return 0;

  const doc = buildSkillSearchDocument(skill);
  let score = 0;

  for (const field of doc.fields) {
    for (const candidate of candidates) {
      score = Math.max(score, fieldScore(field, candidate));
    }
  }

  return score;
}

export function filterAndSortSkills(skills: SkillDefinition[], query: string): SkillDefinition[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return skills;

  return skills
    .map((skill) => ({ skill, score: scoreSkillMatch(skill, normalized) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name, "zh-CN"))
    .map((item) => item.skill);
}
