import type { GoogleServer } from "@shikanime-studio/vfs/google-fixture";
import type { SendingRules } from "../transfer-store";
import type { Hosting } from "./drive-host";
import { readdirSync, readFileSync } from "node:fs";
import { Unavailable } from "@shikanime-studio/vfs";
import { makeGoogleContents } from "@shikanime-studio/vfs/google";
import { makeGoogleServer } from "@shikanime-studio/vfs/google-fixture";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { GoogleScope } from "./drive-host";

/** What the tests of the drive share: Cloudflare's own database and bucket. */

type Env = Pick<Cloudflare.Env, "DB" | "BUCKET">;
export type Platform = Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

/** Everyone may use as much as they are likely to, as fast as they like. */
export const plenty = {
  quota: () => Effect.succeed(1024 ** 3),
  mostFor: () => Effect.succeed(1024 ** 3),
  mostOfAll: Effect.succeed(1024 ** 4),
  isTooFast: () => Effect.succeed(false),
} satisfies Pick<Hosting, "quota"> & SendingRules;

/** They are empty, with every table that the app has. */
export async function startPlatform(): Promise<Platform> {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const folder = new URL("../../../migrations/", import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const statements = readFileSync(new URL(name, folder), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => platform.env.DB.prepare(statement));
    await platform.env.DB.batch(statements);
  }
  return platform;
}

export const emailOf = (id: string) => `${id}@drive.test`;
let people = 0;

/** Someone new, whom Accounts knows by another id than this app. */
export async function newPerson({ env: { DB } }: Platform): Promise<string> {
  const id = `person-${String(people++)}`;
  await DB.batch([
    DB.prepare(
      `insert into user (id, name, email, email_verified, created_at, updated_at)
       values (?, ?, ?, 1, 0, 0)`,
    ).bind(id, id, emailOf(id)),
    DB.prepare(
      `insert into account
        (id, account_id, provider_id, user_id, created_at, updated_at)
       values (?, ?, 'accounts', ?, 0, 0)`,
    ).bind(id, `accounts-${id}`, id),
  ]);
  return id;
}

/** The Google Drives of people, and which of them they connected. */
export function makeGoogles(platform: () => Platform) {
  const servers = new Map<string, GoogleServer>();
  /** Who took the permission back at Google, which nobody tells us. */
  const revoked = new Set<string>();
  const google: NonNullable<Hosting["google"]> = (id) =>
    makeGoogleContents({
      token: Effect.suspend(() =>
        revoked.has(id)
          ? Effect.fail(new Unavailable({ message: "No permission" }))
          : Effect.succeed("token"),
      ),
      fetch: (input, init) => {
        const server = servers.get(id);
        if (!server) throw new Error(`${id} has no Google Drive`);
        return server.fetch(input, init);
      },
    });
  return {
    google,
    revoked,
    connect: async (
      id: string,
      {
        scope = `openid,email,${GoogleScope}`,
        server = makeGoogleServer(),
      } = {},
    ) => {
      servers.set(id, server);
      await platform()
        .env.DB.prepare(
          `insert into account
            (id, account_id, provider_id, user_id, scope, created_at, updated_at)
           values (?, ?, 'google', ?, ?, 0, 0)`,
        )
        .bind(`google-${id}`, `google-${id}`, id, scope)
        .run();
      return server;
    },
    disconnect: (id: string) =>
      platform()
        .env.DB.prepare(
          "delete from account where provider_id = 'google' and user_id = ?",
        )
        .bind(id)
        .run(),
  };
}
