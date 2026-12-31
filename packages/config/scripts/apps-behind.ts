#!/usr/bin/env node
// Compares main with what is live, and prints the apps that are behind it, for
// `deploy.yaml`. An app whose live database waits for a migration is left out,
// with a warning. It changes nothing.
//
//   node packages/config/scripts/apps-behind.ts accounts boites
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { commitIn, stateOf, versionsIn } from "../src/live-version.ts";
import { pendingAmong } from "../src/pending-migrations.ts";
import { answerOf, askMigrations, askWrangler } from "./ask-wrangler.ts";

/** What every app is built from, next to its own folder. */
const shared = [
  "packages",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
];

/** The last commit that changes an app. Its deploy is tagged with it. */
async function wantedOf(folder: string) {
  const words = ["log", "-1", "--format=%H", "--", folder, ...shared];
  return (await answerOf("git", words, ".")).trim();
}

async function liveOf(folder: string) {
  const ids = versionsIn(await askWrangler(folder, "deployments", "status"));
  const answers = ids.map((id) => askWrangler(folder, "versions", "view", id));
  return (await Promise.all(answers)).map((answer) => commitIn(answer));
}

async function pendingOf(folder: string) {
  const migrations = join(folder, "migrations");
  if (!existsSync(migrations)) return [];
  return pendingAmong(
    readdirSync(migrations),
    await askMigrations(folder, "--remote"),
  );
}

async function lookAt(app: string) {
  const folder = join("apps", app);
  const [wanted, live, pending] = await Promise.all([
    wantedOf(folder),
    liveOf(folder),
    pendingOf(folder),
  ]);
  const state = stateOf({ wanted, live, pending });
  // GitHub shows a line that starts like this on the page of the run.
  const mark = state === "held back" ? "::warning::" : "";
  const why = pending.length > 0 ? `, waits for ${pending.join(", ")}` : "";
  console.error(`${mark}${app} is ${state}${why}`);
  return { app, wanted, state };
}

const looked = await Promise.all(process.argv.slice(2).map(lookAt));
const behind = looked
  .filter(({ state }) => state === "behind")
  .map(({ app, wanted }) => ({ app, wanted }));
console.log(`behind=${JSON.stringify(behind)}`);
