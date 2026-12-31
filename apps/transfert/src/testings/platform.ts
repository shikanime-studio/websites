import type { Stores } from "../lib/stores";
import type { SendingRules } from "../lib/transfer-store";
import type { Schema } from "../schema";
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";

/** What the tests share: Cloudflare's own database and bucket. */

type Env = Pick<Cloudflare.Env, "DB" | "BUCKET">;
export type Platform = Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

/** Everyone may use as much as they are likely to, as fast as they like. */
export const plenty = {
  mostFor: () => Effect.succeed(1024 ** 3),
  mostOfAll: Effect.succeed(1024 ** 4),
  isTooFast: () => Effect.succeed(false),
} satisfies SendingRules;

/** They are empty, with every table that the app has. */
export async function startPlatform(): Promise<Platform> {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const folder = new URL("../../migrations/", import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const statements = readFileSync(new URL(name, folder), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => platform.env.DB.prepare(statement));
    await platform.env.DB.batch(statements);
  }
  return platform;
}

/** Where links are kept, for tests in which Boites keeps nothing. */
export const storesOf = ({ env: { DB, BUCKET } }: Platform): Stores => ({
  db: drizzle<Schema>(DB),
  bucket: BUCKET,
  letGo: () => Effect.void,
});

let people = 0;

export type Person = Awaited<ReturnType<typeof newPerson>>;

/** The id in Accounts of someone whom `newPerson` made. */
export const inAccounts = (id: string) => `accounts-${id}`;

/** Someone new, whom Accounts knows by another id than this app. */
export async function newPerson({ env: { DB } }: Platform, name = "Someone") {
  const id = `person-${String(people++)}`;
  const email = `${id}@people.test`;
  await DB.batch([
    DB.prepare(
      `insert into user (id, name, email, email_verified, created_at, updated_at)
       values (?, ?, ?, 1, 0, 0)`,
    ).bind(id, name, email),
    DB.prepare(
      `insert into account
        (id, account_id, provider_id, user_id, created_at, updated_at)
       values (?, ?, 'accounts', ?, 0, 0)`,
    ).bind(id, inAccounts(id), id),
  ]);
  return { id, name, email, image: null };
}
