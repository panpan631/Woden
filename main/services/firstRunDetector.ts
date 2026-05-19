import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

interface FirstRunState {
  /** Whether the onboarding flow has been completed */
  completed: boolean;
  /** ISO timestamp when onboarding was completed */
  completedAt: string | null;
}

function getStatePath(userDataPath: string): string {
  return path.join(userDataPath, "first-run.json");
}

const DEFAULT_STATE: FirstRunState = {
  completed: false,
  completedAt: null,
};

export async function isFirstRun(userDataPath: string): Promise<boolean> {
  const filePath = getStatePath(userDataPath);

  if (!existsSync(filePath)) {
    return true;
  }

  try {
    const content = await readFile(filePath, "utf-8");
    const state = JSON.parse(content) as FirstRunState;
    return !state.completed;
  } catch {
    return true;
  }
}

export async function markOnboardingComplete(userDataPath: string): Promise<void> {
  const filePath = getStatePath(userDataPath);
  await mkdir(path.dirname(filePath), { recursive: true });

  const state: FirstRunState = {
    completed: true,
    completedAt: new Date().toISOString(),
  };

  await writeFile(filePath, JSON.stringify(state, null, 2), "utf-8");
}
