/**
 * Internal query and persist helpers for AI Conversation Repository.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 *
 * Accept narrow parameters: db, dbPath.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Database, SqlValue } from "sql.js";

export function queryRows<T extends object>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T[] {
  const statement = db.prepare(sql);
  const rows: T[] = [];
  try {
    statement.bind(params);
    while (statement.step()) {
      rows.push(statement.getAsObject() as T);
    }
  } finally {
    statement.free();
  }
  return rows;
}

export async function persistDb(
  db: Database,
  dbPath?: string
): Promise<void> {
  if (!dbPath) return;
  await mkdir(path.dirname(dbPath), { recursive: true });
  await writeFile(dbPath, Buffer.from(db.export()));
}