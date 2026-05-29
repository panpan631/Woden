/**
 * Tests for SkillCard routing rule: runtimeExecutor → onLaunch
 *
 * Verifies:
 * - Skill with runtimeExecutor (even status "unwired") calls onLaunch, not onOpen
 * - Skill without runtimeExecutor and status "unwired" calls onOpen
 * - Skill with status "ready" still calls onLaunch
 *
 * Safe fallback: static text analysis confirms source contains required patterns.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SkillCard } from "../renderer/components/skills/SkillCard";
import type { SkillDefinition } from "../shared/skills/types";

// ── Mock child components ────────────────────────────────────────────────────
// These are complex UI sub-components we don't need for routing tests.

vi.mock("../renderer/components/ui/woden-card", () => ({
  WodenCard: ({ children, ...props }: any) => {
    // Pass through the "as" prop so it renders as the intended element
    const Tag = props.as ?? "div";
    const { as, compact, className, ...rest } = props;
    return <Tag {...rest} className={className}>{children}</Tag>;
  },
}));

vi.mock("../renderer/components/ui/woden-badge", () => ({
  WodenCategoryBadge: ({ category }: { category: string }) => (
    <span data-testid="woden-category-badge">{category}</span>
  ),
}));

vi.mock("../renderer/components/skills/skillIconSystem", () => ({
  SkillCapabilityIcon: () => <span data-testid="skill-icon" />,
}));

vi.mock("../renderer/components/skills/SkillRuntimeStatusBadge", () => ({
  SkillRuntimeStatusBadge: ({ status }: { status: string }) => (
    <span data-testid="runtime-status-badge">{status}</span>
  ),
}));

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeSkill(overrides: Partial<SkillDefinition> = {}): SkillDefinition {
  return {
    id: "test-skill",
    name: "Test Skill",
    description: "A test skill",
    category: "utility",
    version: "1.0.0",
    kind: "imported",
    icon: "test",
    ...overrides,
  } as SkillDefinition;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("SkillCard handleOpen routing", () => {
  let onOpen: ReturnType<typeof vi.fn>;
  let onLaunch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onOpen = vi.fn();
    onLaunch = vi.fn();
  });

  function openSkillThroughDock(container: HTMLElement) {
    // Click the "..." more button to open the dock
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);

    // Click the "打开" button in the dock
    const openBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "打开"
    );
    expect(openBtn).not.toBeNull();
    fireEvent.click(openBtn!);
  }

  it("routes to onLaunch when skill has runtimeExecutor even with status 'unwired'", () => {
    const skill = makeSkill({ runtimeExecutor: "environment_check" });
    const { container } = render(
      <SkillCard
        skill={skill}
        onOpen={onOpen}
        onLaunch={onLaunch}
        runtimeStatus={{ status: "unwired", missing: [] }}
      />
    );

    openSkillThroughDock(container);

    expect(onLaunch).toHaveBeenCalledTimes(1);
    expect(onLaunch).toHaveBeenCalledWith(skill);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("routes to onOpen when skill has NO runtimeExecutor and status is 'unwired'", () => {
    const skill = makeSkill(); // no runtimeExecutor
    const { container } = render(
      <SkillCard
        skill={skill}
        onOpen={onOpen}
        onLaunch={onLaunch}
        runtimeStatus={{ status: "unwired", missing: [] }}
      />
    );

    openSkillThroughDock(container);

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(skill);
    expect(onLaunch).not.toHaveBeenCalled();
  });

  it("routes to onLaunch when status is 'ready' (regression test)", () => {
    const skill = makeSkill();
    const { container } = render(
      <SkillCard
        skill={skill}
        onOpen={onOpen}
        onLaunch={onLaunch}
        runtimeStatus={{ status: "ready", missing: [] }}
      />
    );

    openSkillThroughDock(container);

    expect(onLaunch).toHaveBeenCalledTimes(1);
    expect(onLaunch).toHaveBeenCalledWith(skill);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("routes to onOpen when both runtimeExecutor and onLaunch are missing", () => {
    const skill = makeSkill();
    const { container } = render(
      <SkillCard
        skill={skill}
        onOpen={onOpen}
        // no onLaunch
        runtimeStatus={{ status: "unwired", missing: [] }}
      />
    );

    openSkillThroughDock(container);

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(skill);
  });
});

// ── Static safety tests ───────────────────────────────────────────────────────
// These verify the source file contains the expected patterns regardless of
// component rendering, serving as a regression guard against refactors.

import * as fs from "fs";
import * as path from "path";
import { beforeAll } from "vitest";

describe("SkillCard static source analysis", () => {
  const sourcePath = path.resolve(
    __dirname,
    "..",
    "renderer",
    "components",
    "skills",
    "SkillCard.tsx"
  );
  let source: string;

  beforeAll(() => {
    source = fs.readFileSync(sourcePath, "utf-8");
  });

  it("contains runtimeExecutor pattern for routing logic", () => {
    expect(source).toContain("runtimeExecutor");
  });

  it("contains hasRuntimeExecutor variable", () => {
    expect(source).toContain("hasRuntimeExecutor");
  });

  it("still checks runtimeStatus.status === 'ready' as fallback", () => {
    expect(source).toContain('runtimeStatus.status === "ready"');
  });

  it("has the explanatory comment about imported controlled runtime skills", () => {
    expect(source).toContain("Imported Controlled Runtime skills");
    expect(source).toContain("executeControlledRuntime");
  });
});