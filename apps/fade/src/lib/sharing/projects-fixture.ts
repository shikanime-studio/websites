import type { Schema } from "../../schema";
import type { Database } from "./shared-projects";
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/d1";
import { getPlatformProxy } from "wrangler";

const migrations = new URL("../../../migrations/", import.meta.url);

/** Fade's database as Cloudflare runs it, made by the migrations of the app. */
export async function openDatabase() {
  const platform = await getPlatformProxy<Pick<Cloudflare.Env, "DB">>({
    persist: false,
  });
  const { DB } = platform.env;
  const files = readdirSync(migrations).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const statements = readFileSync(new URL(name, migrations), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => DB.prepare(statement));
    await DB.batch(statements);
  }
  const db: Database = drizzle<Schema>(DB);
  return {
    db,
    query: (sql: string, ...values: unknown[]) =>
      DB.prepare(sql)
        .bind(...values)
        .all(),
    dispose: () => platform.dispose(),
  };
}
export type TestDatabase = Awaited<ReturnType<typeof openDatabase>>;
