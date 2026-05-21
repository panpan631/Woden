/**
 * Ordered migration registry.
 *
 * Migrations are applied in ascending order by `id`.
 * Each entry provides:
 *  - id:   sequential integer matching the filename number
 *  - name: human-readable label for logging
 *  - up:   migration function (receives the Database instance)
 */
import type { Database } from "sql.js";
import * as m001 from "./001_initial";

export interface Migration {
  id: number;
  name: string;
  up: (db: Database) => void;
}

export const migrations: Migration[] = [
  { id: m001.id, name: m001.name, up: m001.up },
];