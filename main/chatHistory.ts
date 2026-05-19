import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { ChatMessage } from "../shared/types";

function getHistoryPath(userDataPath: string, workspaceId: number): string {
  return path.join(userDataPath, `chat-${workspaceId}.json`);
}

export async function getChatHistory(
  userDataPath: string,
  workspaceId: number
): Promise<ChatMessage[]> {
  const filePath = getHistoryPath(userDataPath, workspaceId);

  if (!existsSync(filePath)) {
    return [];
  }

  try {
    const content = await readFile(filePath, "utf-8");
    const parsed = JSON.parse(content) as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item): item is ChatMessage =>
        item !== null &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>)["role"] === "string" &&
        typeof (item as Record<string, unknown>)["content"] === "string"
    );
  } catch {
    return [];
  }
}

export async function saveChatHistory(
  userDataPath: string,
  workspaceId: number,
  messages: ChatMessage[]
): Promise<void> {
  const filePath = getHistoryPath(userDataPath, workspaceId);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(messages, null, 2), "utf-8");
}

export async function deleteChatHistory(
  userDataPath: string,
  workspaceId: number
): Promise<void> {
  const filePath = getHistoryPath(userDataPath, workspaceId);
  await rm(filePath, { force: true });
}
