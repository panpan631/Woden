/**
 * Module-level singleton for sql.js runtime.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 */

import path from "node:path";
import initSqlJs, { type SqlJsStatic } from "sql.js";

let sqlRuntime: Promise<SqlJsStatic> | null = null;

function defaultWasmPath(file: string): string {
  return path.join(process.cwd(), "node_modules", "sql.js", "dist", file);
}

export function getSqlRuntime(wasmPath?: string): Promise<SqlJsStatic> {
  if (!sqlRuntime) {
    sqlRuntime = initSqlJs({
      locateFile: (file: string) => wasmPath ?? defaultWasmPath(file),
    });
  }
  return sqlRuntime as Promise<SqlJsStatic>;
}