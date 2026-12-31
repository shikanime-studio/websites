import type { Guest } from "../lib/sharing/invitations";
import type { Database } from "../platform";
import type { Schema } from "../schema";
import { applyMigrations } from "@shikanime-studio/config/apply-migrations";
import { drizzle } from "drizzle-orm/d1";
import { getPlatformProxy } from "wrangler";

const migrations = new URL("../../migrations/", import.meta.url);

/** Someone who signed in to Fade with their account. */
export interface TestPerson extends Guest {
  readonly name: string;
  readonly image: null;
  readonly email: string;
}

/** Fade's database as Cloudflare runs it, made by the migrations of the app. */
export async function openDatabase() {
  const platform = await getPlatformProxy<Pick<Cloudflare.Env, "DB">>({
    persist: false,
  });
  const { DB } = platform.env;
  await applyMigrations(DB, migrations);
  const db: Database = drizzle<Schema>(DB);
  const query = (sql: string, ...values: unknown[]) =>
    DB.prepare(sql)
      .bind(...values)
      .all();

  const newPerson = async ({
    person = crypto.randomUUID() as string,
    name = "Someone",
    isChecked = true,
  } = {}): Promise<TestPerson> => {
    const user = crypto.randomUUID();
    const email = `${user}@example.com`;
    await query(
      `insert into user
        (id, name, email, email_verified, created_at, updated_at)
       values (?, ?, ?, ?, 0, 0)`,
      ...[user, name, email, Number(isChecked)],
    );
    await query(
      `insert into account
        (id, account_id, provider_id, user_id, created_at, updated_at)
       values (?, ?, 'accounts', ?, 0, 0)`,
      ...[user, person, user],
    );
    return { user, person, name, email, image: null };
  };

  return {
    ...{ db, query, newPerson },
    dispose: () => platform.dispose(),
  };
}
export type TestDatabase = Awaited<ReturnType<typeof openDatabase>>;
