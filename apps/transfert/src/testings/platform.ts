import type { Stores } from "../lib/stores";
import type { SendingRules } from "../lib/transfer-store";
import { applyMigrations } from "@shikanime-studio/config/apply-migrations";
import { openD1 } from "@shikanime-studio/platform/cloudflare";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { r2Bucket } from "../lib/bucket";
import { usualLetGo } from "./policy";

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
  await applyMigrations(
    platform.env.DB,
    new URL("../../migrations/", import.meta.url),
  );
  return platform;
}

/** Where links are kept, for tests in which Boites keeps nothing. */
export const storesOf = ({ env: { DB, BUCKET } }: Platform): Stores => ({
  db: openD1(DB),
  bucket: r2Bucket(BUCKET),
  letGo: () => Effect.void,
  policy: usualLetGo,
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
