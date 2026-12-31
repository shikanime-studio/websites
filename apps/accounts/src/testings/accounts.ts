import { readdirSync, readFileSync } from "node:fs";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { getPlatformProxy } from "wrangler";
import { closedHandlePaths, handlePlugin } from "../lib/handles/handle-plugin";
import * as schema from "../schema";
import { cookieOf } from "./cookies";
import { addressOf } from "./people";

/**
 * Accounts on a database that is Cloudflare's own, run here, made by
 * the migrations of the app. People have a password, to sign in without Google.
 */

const Site = "https://accounts.test";
const migrations = new URL("../../migrations/", import.meta.url);

type Database = Cloudflare.Env["DB"];

export interface TestPerson {
  readonly id: string;
  readonly email: string;
  /** Of a request that they make while they are signed in. */
  readonly headers: Headers;
}

const statementsOf = (file: string) =>
  readFileSync(new URL(file, migrations), "utf8").split(
    "--> statement-breakpoint",
  );

async function migrate(DB: Database) {
  const files = readdirSync(migrations).filter((name) => name.endsWith(".sql"));
  for (const file of files.sort()) {
    await DB.batch(statementsOf(file).map((sql) => DB.prepare(sql)));
  }
}

const queryOn =
  (DB: Database) =>
  (sql: string, ...values: unknown[]) =>
    DB.prepare(sql)
      .bind(...values)
      .all();
type Query = ReturnType<typeof queryOn>;

/** Better Auth as Accounts sets it up, with passwords. */
const serverOn = (db: ReturnType<typeof drizzle<schema.Schema>>) =>
  betterAuth({
    baseURL: Site,
    secret: "only-for-the-tests-0123456789-0123456789",
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
      usePlural: true,
    }),
    emailAndPassword: { enabled: true },
    rateLimit: { enabled: false },
    disabledPaths: [...closedHandlePaths],
    plugins: [handlePlugin()],
  });

async function signUp(
  server: ReturnType<typeof serverOn>,
): Promise<TestPerson> {
  const email = addressOf(crypto.randomUUID());
  const { headers, response } = await server.api.signUpEmail({
    body: { email, name: email, password: "a-password-for-tests" },
    returnHeaders: true,
  });
  const cookie = cookieOf(headers);
  return {
    id: response.user.id,
    email,
    headers: new Headers({ cookie, origin: Site }),
  };
}

/** What people let the apps do. */
const consentsWith = (query: Query) => ({
  /** Remembers that someone let an app use their account. */
  allow: async (person: string, app: string, scopes: readonly string[]) => {
    await query(
      `insert or ignore into oauth_client (id, client_id, redirect_uris)
       values (?, ?, '[]')`,
      app,
      app,
    );
    await query(
      `insert into oauth_consent
        (id, client_id, user_id, scopes, created_at, updated_at)
       values (?, ?, ?, ?, 0, 0)`,
      crypto.randomUUID(),
      app,
      person,
      JSON.stringify(scopes),
    );
  },
  disallow: (person: string, app: string) =>
    query(
      "delete from oauth_consent where user_id = ? and client_id = ?",
      person,
      app,
    ),
});

export async function openAccounts() {
  const platform = await getPlatformProxy<Pick<Cloudflare.Env, "DB">>({
    persist: false,
  });
  const { DB } = platform.env;
  await migrate(DB);
  const db = drizzle<schema.Schema>(DB);
  const server = serverOn(db);
  const query = queryOn(DB);

  return {
    db,
    query,
    dispose: () => platform.dispose(),
    ...consentsWith(query),
    /** Someone new, who is signed in. */
    newPerson: async (isVerified = true): Promise<TestPerson> => {
      const person = await signUp(server);
      if (isVerified) {
        await query(
          "update user set email_verified = 1 where id = ?",
          person.id,
        );
      }
      return person;
    },
  };
}
export type TestAccounts = Awaited<ReturnType<typeof openAccounts>>;
