/**
 * Migration 001 – Initial Baseline
 *
 * Marks the current stable schema as the baseline.
 * This is intentionally a no-op: existing repositories already
 * handle their own CREATE TABLE IF NOT EXISTS logic.
 *
 * This migration exists solely to establish version tracking
 * so that future migrations (002+) can be applied incrementally.
 */
import type { Database } from "sql.js";

export const id = 1;
export const name = "initial_baseline";

export function up(_db: Database): void {
  // No-op: baseline already established by repository initializers.
}