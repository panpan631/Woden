import type { WorkspaceInput, WorkspaceTool, WorkspaceToolType } from "./types";

type RawWorkspaceInput = Partial<Record<keyof WorkspaceInput, unknown>>;

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

// ── Primitive helpers ─────────────────────────────────────────────────────────

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeArray(value: unknown, field: "commands" | "urls" | "files"): string[] {
  if (value === undefined) return [];

  if (!Array.isArray(value)) {
    throw new ValidationError(`${field} must be an array`);
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

// ── Tool normalization (handles legacy {name,command} and new format) ─────────

const VALID_TOOL_TYPES = new Set<WorkspaceToolType>([
  "app", "file", "folder", "url", "script", "command"
]);

/** Deterministic id for tools migrated from legacy format. */
function legacyId(index: number, name: string): string {
  return `legacy_${index}_${name.trim().replace(/\W+/g, "")}`;
}

/**
 * Normalise a single raw tool value to WorkspaceTool.
 * Accepts both the legacy `{name, command}` shape and the new full shape.
 * Returns null for anything that cannot be salvaged.
 */
function normalizeTool(raw: unknown, index: number): WorkspaceTool | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;

  const name = typeof item["name"] === "string" ? item["name"].trim() : "";
  if (!name) return null;

  // ── New format: has id, type, target ──────────────────────────────────────
  if (
    typeof item["id"] === "string" &&
    typeof item["type"] === "string" &&
    typeof item["target"] === "string"
  ) {
    const type: WorkspaceToolType = VALID_TOOL_TYPES.has(item["type"] as WorkspaceToolType)
      ? (item["type"] as WorkspaceToolType)
      : "command";

    const order =
      typeof item["order"] === "number" && Number.isFinite(item["order"])
        ? item["order"]
        : index;

    return {
      id: item["id"].trim() || legacyId(index, name),
      name,
      type,
      target: item["target"].trim(),
      order,
      args: Array.isArray(item["args"])
        ? (item["args"] as unknown[]).filter((a): a is string => typeof a === "string")
        : undefined,
      autoStart:
        typeof item["autoStart"] === "boolean"
          ? item["autoStart"]
          : undefined,
      launchDelaySeconds:
        typeof item["launchDelaySeconds"] === "number" && Number.isFinite(item["launchDelaySeconds"])
          ? Math.max(0, Math.floor(item["launchDelaySeconds"]))
          : undefined,
      createdAt:
        typeof item["createdAt"] === "string"
          ? item["createdAt"]
          : new Date().toISOString()
    };
  }

  // ── Legacy format: {name, command} ────────────────────────────────────────
  if (typeof item["command"] === "string") {
    const command = item["command"].trim();
    if (!command) return null;
    return {
      id: legacyId(index, name),
      name,
      type: "command",
      target: command,
      createdAt: new Date().toISOString()
    };
  }

  return null;
}

/**
 * Normalise an array of raw tool values.
 * Exported so the repository can reuse it instead of duplicating the logic.
 *
 * Order: if a tool already has an explicit `order`, it is preserved.
 * Otherwise, the array index is assigned, so existing tools maintain
 * their current relative order without a migration.
 */
export function normalizeTools(value: unknown): WorkspaceTool[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw, i) => {
    const tool = normalizeTool(raw, i);
    if (!tool) return [];
    return [tool];
  });
}

// ── Workspace input validation ────────────────────────────────────────────────

export function validateWorkspaceInput(input: RawWorkspaceInput): WorkspaceInput {
  const name = normalizeText(input.name);

  if (!name) {
    throw new ValidationError("Workspace name is required");
  }

  return {
    name,
    pinned: typeof input.pinned === "boolean" ? input.pinned : false,
    description: normalizeText(input.description),
    projectFolder: normalizeText(input.projectFolder),
    openProjectFolderOnLaunch:
      typeof input.openProjectFolderOnLaunch === "boolean"
        ? input.openProjectFolderOnLaunch
        : false,
    commands: normalizeArray(input.commands, "commands"),
    urls: normalizeArray(input.urls, "urls"),
    files: normalizeArray(input.files, "files"),
    aiContext: typeof input.aiContext === "string" ? input.aiContext.trim() : "",
    tools: normalizeTools(input.tools)
  };
}