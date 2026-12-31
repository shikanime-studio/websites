import type { App, Workspaces } from "./app-builds.ts";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Schema } from "effect";

const readManifest = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      name: Schema.NonEmptyString,
      dependencies: Schema.optionalKey(
        Schema.Record(Schema.String, Schema.String),
      ),
      devDependencies: Schema.optionalKey(
        Schema.Record(Schema.String, Schema.String),
      ),
    }),
  ),
);

/** Each app and package of the repository, by its folder. */
export const workspacesIn = (root: string): Workspaces =>
  Object.fromEntries(
    ["apps", "packages"]
      .flatMap((group) =>
        readdirSync(join(root, group)).map((name) => `${group}/${name}`),
      )
      .map((path) => [path, join(root, path, "package.json")] as const)
      .filter(([, file]) => existsSync(file))
      .map(([path, file]) => [path, readManifest(readFileSync(file, "utf8"))]),
  );

/** The apps that are online: they have a `wrangler.jsonc`. */
export const appsIn = (root: string): App[] =>
  readdirSync(join(root, "apps"))
    .filter((name) => existsSync(join(root, "apps", name, "wrangler.jsonc")))
    .sort()
    .map((name) => ({
      name,
      hasDatabase: existsSync(join(root, "apps", name, "migrations")),
    }));
