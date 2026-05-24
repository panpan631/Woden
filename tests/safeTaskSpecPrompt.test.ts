/**
 * SafeTaskSpec Prompt Builder Tests v0
 *
 * Verifies that buildSafeTaskSpecPrompt produces a deterministic,
 * stable prompt with exactly the sections and rules required by the
 * SafeTaskSpec Prompt Contract.
 */

import { describe, it, expect } from "vitest";
import { buildSafeTaskSpecPrompt } from "../shared/safeTaskSpecPrompt";

// ── Helpers ────────────────────────────────────────────────────────────────

const MINIMAL_PARAMS = { userRequest: "List all files in the project" };

function defaultParams(overrides?: Partial<typeof MINIMAL_PARAMS> & {
  availableFiles?: string[];
  availableFolders?: string[];
  workspaceHint?: string;
}) {
  return { ...MINIMAL_PARAMS, ...overrides };
}

// ── Section headings ───────────────────────────────────────────────────────

const SECTION_HEADINGS = [
  "## Role",
  "## Task",
  "## User Request",
  "## Available Context",
  "## SafeTaskSpec Schema",
  "## Risk Classification Rules",
  "## Safety Rules",
  "## Output Format",
];

// ── Tests ──────────────────────────────────────────────────────────────────

describe("buildSafeTaskSpecPrompt", () => {
  // ── Section structure ───────────────────────────────────────────────

  it("includes all stable section headings in order", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    const lines = prompt.split("\n");

    // Collect heading lines in order of appearance
    const headingsFound = lines.filter((l) =>
      SECTION_HEADINGS.some((h) => l.startsWith(h))
    );

    expect(headingsFound).toHaveLength(SECTION_HEADINGS.length);
    for (let i = 0; i < SECTION_HEADINGS.length; i++) {
      expect(headingsFound[i]).toBe(SECTION_HEADINGS[i]);
    }
  });

  // ── User Request inclusion ──────────────────────────────────────────

  it("includes the userRequest text", () => {
    const prompt = buildSafeTaskSpecPrompt({
      userRequest: "Read config.json",
    });
    expect(prompt).toContain("Read config.json");
  });

  it("includes userRequest with special characters", () => {
    const prompt = buildSafeTaskSpecPrompt({
      userRequest: "Run script: build.sh --env=prod",
    });
    expect(prompt).toContain("Run script: build.sh --env=prod");
  });

  // ── Available Context ───────────────────────────────────────────────

  it("includes availableFiles when provided", () => {
    const prompt = buildSafeTaskSpecPrompt(
      defaultParams({ availableFiles: ["src/index.ts", "package.json"] })
    );
    expect(prompt).toContain("src/index.ts");
    expect(prompt).toContain("package.json");
    expect(prompt).toContain("Available files:");
  });

  it("does not mention files when availableFiles is not provided", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).not.toContain("Available files:");
  });

  it("includes availableFolders when provided", () => {
    const prompt = buildSafeTaskSpecPrompt(
      defaultParams({ availableFolders: ["src/", "tests/"] })
    );
    expect(prompt).toContain("src/");
    expect(prompt).toContain("tests/");
    expect(prompt).toContain("Available folders:");
  });

  it("does not mention folders when availableFolders is not provided", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).not.toContain("Available folders:");
  });

  it("includes workspaceHint when provided", () => {
    const prompt = buildSafeTaskSpecPrompt(
      defaultParams({ workspaceHint: "Node.js project with TypeScript" })
    );
    expect(prompt).toContain("Node.js project with TypeScript");
    expect(prompt).toContain("Workspace hint:");
  });

  it("does not mention workspace hint when not provided", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).not.toContain("Workspace hint:");
  });

  it("shows 'No additional context provided' when no context is given", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("No additional context provided.");
  });

  it("does not show 'No additional context provided' when context is given", () => {
    const prompt = buildSafeTaskSpecPrompt(
      defaultParams({ availableFiles: ["file.txt"] })
    );
    expect(prompt).not.toContain("No additional context provided.");
  });

  // ── Schema fields ───────────────────────────────────────────────────

  it("includes SafeTaskSpec schema fields", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);

    // Core fields
    expect(prompt).toContain('"id"');
    expect(prompt).toContain('"userGoal"');
    expect(prompt).toContain('"category"');
    expect(prompt).toContain('"riskType"');
    expect(prompt).toContain('"inputScope"');
    expect(prompt).toContain('"outputPolicy"');
    expect(prompt).toContain('"allowedActions"');
    expect(prompt).toContain('"forbiddenActions"');
    expect(prompt).toContain('"executionMode"');
    expect(prompt).toContain('"requiresPreview"');
    expect(prompt).toContain('"requiresConfirmation"');
    expect(prompt).toContain('"auditRequired"');
    expect(prompt).toContain('"missingInfo"');

    // Nested fields
    expect(prompt).toContain('"files"');
    expect(prompt).toContain('"folders"');
    expect(prompt).toContain('"mode"');
    expect(prompt).toContain('"targetPath"');
    expect(prompt).toContain('"allowOverwrite"');
  });

  // ── Enum values ─────────────────────────────────────────────────────

  it("includes all category enum values", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("file");
    expect(prompt).toContain("document");
    expect(prompt).toContain("spreadsheet");
    expect(prompt).toContain("script");
    expect(prompt).toContain("business");
    expect(prompt).toContain("unknown");
  });

  it("includes all riskType enum values", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("read_only");
    expect(prompt).toContain("new_output");
    expect(prompt).toContain("rename_move");
    expect(prompt).toContain("overwrite_modify");
    expect(prompt).toContain("delete");
    expect(prompt).toContain("dependency_install");
    expect(prompt).toContain("unknown");
  });

  it("includes all executionMode enum values", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("preview_only");
    expect(prompt).toContain("dry_run_first");
    expect(prompt).toContain("confirm_before_execute");
  });

  it("includes all output mode enum values", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("none");
    expect(prompt).toContain("new_file");
    expect(prompt).toContain("new_folder");
    expect(prompt).toContain("modify_existing");
    expect(prompt).toContain("rename_or_move");
  });

  // ── Output format rules ─────────────────────────────────────────────

  it("requires JSON-only output", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("Output valid JSON only");
  });

  it("forbids markdown fences", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("Do NOT wrap the JSON in markdown code fences");
  });

  it("forbids explanation / extra text", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain(
      "Do NOT include any explanation, commentary, or extra text before or after the JSON"
    );
  });

  it("says do not invent file paths", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    // Should appear in both Risk Classification Rules and Output Format
    expect(prompt).toContain("Do not invent file paths");
  });

  it("says missing info goes into missingInfo", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("missingInfo");
  });

  // ── Safety rules ────────────────────────────────────────────────────

  it("says auditRequired always true", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("auditRequired must always be true");
  });

  it("says allowOverwrite defaults false", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("allowOverwrite must default to false");
  });

  it("says requiresConfirmation true for all except read_only", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain(
      "requiresConfirmation must be true for all risks except read_only"
    );
    expect(prompt).toContain("requiresConfirmation");
  });

  it("forbids hidden background execution", () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("Hidden background execution is forbidden");
  });

  // ── Determinism ─────────────────────────────────────────────────────

  it("is deterministic for the same input", () => {
    const params = {
      userRequest: "Update README with build instructions",
      availableFiles: ["README.md", "DEVELOPMENT.md"],
      availableFolders: ["docs/"],
      workspaceHint: "Documentation project",
    };

    const prompt1 = buildSafeTaskSpecPrompt(params);
    const prompt2 = buildSafeTaskSpecPrompt(params);

    expect(prompt1).toBe(prompt2);
  });

  it("is deterministic for minimal input", () => {
    const prompt1 = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    const prompt2 = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt1).toBe(prompt2);
  });

  it("is deterministic for empty arrays", () => {
    const params = {
      userRequest: "List contents",
      availableFiles: [] as string[],
      availableFolders: [] as string[],
    };
    const prompt1 = buildSafeTaskSpecPrompt(params);
    const prompt2 = buildSafeTaskSpecPrompt(params);
    expect(prompt1).toBe(prompt2);
  });

  // ── Non-mutation ────────────────────────────────────────────────────

  it("does not mutate params arrays", () => {
    const files = ["a.ts", "b.ts"];
    const folders = ["src/"];

    const params = {
      userRequest: "Build project",
      availableFiles: files,
      availableFolders: folders,
    };

    const originalFiles = [...files];
    const originalFolders = [...folders];

    buildSafeTaskSpecPrompt(params);

    expect(params.availableFiles).toEqual(originalFiles);
    expect(params.availableFolders).toEqual(originalFolders);
  });

  it("does not mutate empty arrays", () => {
    const files: string[] = [];
    const params = {
      userRequest: "Test",
      availableFiles: files,
    };

    buildSafeTaskSpecPrompt(params);

    expect(params.availableFiles).toHaveLength(0);
  });

  // ── Edge cases ──────────────────────────────────────────────────────

  it("handles userRequest with only whitespace", () => {
    const prompt = buildSafeTaskSpecPrompt({ userRequest: "   " });
    expect(prompt).toContain("   ");
  });

  it("handles single-character userRequest", () => {
    const prompt = buildSafeTaskSpecPrompt({ userRequest: "x" });
    expect(prompt).toContain("x");
  });

  it("handles very long userRequest", () => {
    const longRequest = "A".repeat(10000);
    const prompt = buildSafeTaskSpecPrompt({ userRequest: longRequest });
    expect(prompt).toContain(longRequest);
  });

  it("handles many availableFiles", () => {
    const manyFiles = Array.from({ length: 100 }, (_, i) => `file${i}.ts`);
    const prompt = buildSafeTaskSpecPrompt(
      defaultParams({ availableFiles: manyFiles })
    );
    for (const f of manyFiles) {
      expect(prompt).toContain(f);
    }
  });

  it("handles all context fields simultaneously", () => {
    const prompt = buildSafeTaskSpecPrompt({
      userRequest: "Deploy the application",
      availableFiles: ["deploy.sh", "Dockerfile"],
      availableFolders: ["scripts/", "k8s/"],
      workspaceHint: "Production deployment project",
    });

    expect(prompt).toContain("Deploy the application");
    expect(prompt).toContain("deploy.sh");
    expect(prompt).toContain("Dockerfile");
    expect(prompt).toContain("scripts/");
    expect(prompt).toContain("k8s/");
    expect(prompt).toContain("Production deployment project");
  });

  it('uses "unknown" fallback instruction for category', () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    // The prompt tells the AI to use "unknown" when category cannot be determined
    expect(prompt).toContain('use "unknown"');
  });

  it('uses "unknown" fallback instruction for riskType', () => {
    const prompt = buildSafeTaskSpecPrompt(MINIMAL_PARAMS);
    expect(prompt).toContain("riskType cannot be determined");
  });
});