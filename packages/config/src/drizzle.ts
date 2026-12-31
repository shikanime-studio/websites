import type { Config } from "drizzle-kit";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { defineConfig } from "drizzle-kit";
import { Schema } from "effect";

const localDatabases = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";

const base = {
  dialect: "sqlite",
  // Wrangler finds where a statement ends by itself. Drizzle's own marks for it
  // would be moved to another statement by the formatter.
  breakpoints: false,
  out: "./migrations",
  schema: "./src/schema.ts",
} satisfies Config;

const readRemote = Schema.decodeUnknownSync(
  Schema.Struct({
    CLOUDFLARE_ACCOUNT_ID: Schema.NonEmptyString,
    CLOUDFLARE_API_TOKEN: Schema.NonEmptyString,
    CLOUDFLARE_DATABASE_ID: Schema.NonEmptyString,
  }),
);

/** The database `vite dev` works on. */
function localConfig(root: string): Config {
  const directory = path.join(root, localDatabases);
  const file = fs.existsSync(directory)
    ? fs.readdirSync(directory).find((name) => name.endsWith(".sqlite"))
    : undefined;
  // Migrations are written from the schema alone, before any database exists.
  return file
    ? { ...base, dbCredentials: { url: path.join(directory, file) } }
    : base;
}

/** The database people use. */
function remoteConfig(env: NodeJS.ProcessEnv): Config {
  const remote = readRemote(env);
  return {
    ...base,
    driver: "d1-http",
    dbCredentials: {
      accountId: remote.CLOUDFLARE_ACCOUNT_ID,
      databaseId: remote.CLOUDFLARE_DATABASE_ID,
      token: remote.CLOUDFLARE_API_TOKEN,
    },
  };
}

/**
 * Where Drizzle works on an app's D1 database: the local one, unless
 * `REMOTE=true` asks for the one people use.
 */
export function studioDatabase(
  env: NodeJS.ProcessEnv = process.env,
  root = process.cwd(),
): Config {
  const { REMOTE } = env;
  return defineConfig(
    REMOTE === "true" ? remoteConfig(env) : localConfig(root),
  );
}
