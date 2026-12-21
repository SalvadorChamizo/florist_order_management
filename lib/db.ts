import "server-only";
import postgres, { type Sql } from "postgres";
import { requireEnv } from "./env";

// Reused across hot reloads, which would otherwise leak connections.
const globalForDb = globalThis as unknown as { floristSql?: Sql };

export function db(): Sql {
  // `prepare: false` is required by Supabase's transaction pooler.
  return (globalForDb.floristSql ??= postgres(requireEnv("DATABASE_URL"), {
    prepare: false,
    max: 5,
    idle_timeout: 20,
  }));
}
