import type { ProjectAuth } from "./project-auth";
import type { ProjectStore } from "./projects";
import { readdirSync, readFileSync } from "node:fs";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { getPlatformProxy } from "wrangler";
import * as schema from "../../schema";
import { closedHandlePaths, handlePlugin } from "../handles/handle-plugin";
import { closedPaths, projectPlugin } from "./project-plugin";

/**
 * Accounts' projects on a database that is Cloudflare's own, run here, made by
 * the migrations of the app. People have a password, to sign in without Google.
 */

const Site = "https://accounts.test";
const migrations = new URL("../../../migrations/", import.meta.url);

export interface TestPerson {
  readonly id: string;
  readonly email: string;
  /** Of a request that they make while they are signed in. */
  readonly headers: Headers;
}

export async function openAccounts() {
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
  const db = drizzle<schema.Schema>(DB);
  const server = betterAuth({
    baseURL: Site,
    secret: "only-for-the-tests-0123456789-0123456789",
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
      usePlural: true,
    }),
    emailAndPassword: { enabled: true },
    rateLimit: { enabled: false },
    disabledPaths: [...closedPaths, ...closedHandlePaths],
    plugins: [projectPlugin(), handlePlugin()],
  });
  const auth: ProjectAuth = server;
  const store: ProjectStore = { db, auth };

  return {
    store,
    /** What a browser asks Better Auth. */
    handler: (path: string, init: RequestInit) =>
      server.handler(new Request(`${Site}/api/auth${path}`, init)),
    dispose: () => platform.dispose(),
    query: (sql: string, ...values: unknown[]) =>
      DB.prepare(sql)
        .bind(...values)
        .all(),
    /** Someone new, who is signed in. */
    newPerson: async (isVerified = true): Promise<TestPerson> => {
      const email = `${crypto.randomUUID()}@example.com`;
      const { headers, response } = await server.api.signUpEmail({
        body: { email, name: email, password: "a-password-for-tests" },
        returnHeaders: true,
      });
      const { id } = response.user;
      if (isVerified) {
        await DB.prepare("update user set email_verified = 1 where id = ?")
          .bind(id)
          .run();
      }
      const cookie = headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
      return { id, email, headers: new Headers({ cookie, origin: Site }) };
    },
    /** Remembers that someone let an app use their account. */
    allow: async (person: string, app: string, scopes: readonly string[]) => {
      await DB.prepare(
        `insert or ignore into oauth_client (id, client_id, redirect_uris)
         values (?, ?, '[]')`,
      )
        .bind(app, app)
        .run();
      await DB.prepare(
        `insert into oauth_consent
          (id, client_id, user_id, scopes, created_at, updated_at)
         values (?, ?, ?, ?, 0, 0)`,
      )
        .bind(crypto.randomUUID(), app, person, JSON.stringify(scopes))
        .run();
    },
    disallow: (person: string, app: string) =>
      DB.prepare(
        "delete from oauth_consent where user_id = ? and client_id = ?",
      )
        .bind(person, app)
        .run(),
  };
}
export type TestAccounts = Awaited<ReturnType<typeof openAccounts>>;
