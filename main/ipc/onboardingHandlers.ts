import { ipcMain } from "electron";
import { isFirstRun, markOnboardingComplete } from "../services/firstRunDetector";

let userDataPath: string | null = null;

export function setUserDataPath(path: string): void {
  userDataPath = path;
}

export function registerOnboardingHandlers(): void {
  ipcMain.handle("onboarding:isFirstRun", async (): Promise<boolean> => {
    if (!userDataPath) return false;
    return isFirstRun(userDataPath);
  });

  ipcMain.handle("onboarding:complete", async (): Promise<void> => {
    if (!userDataPath) return;
    await markOnboardingComplete(userDataPath);
  });
}
