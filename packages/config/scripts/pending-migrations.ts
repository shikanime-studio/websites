#!/usr/bin/env node
// Fails when the live database of an app still waits for a migration. It only
// reads, and never applies one. Run it in the folder of the app, with
// `pnpm db:pending`, and with `--local` for the database on this computer.
import { readdirSync } from "node:fs";
import process from "node:process";
import { pendingAmong } from "../src/pending-migrations.ts";
import { askMigrations } from "./ask-wrangler.ts";

const place = process.argv.includes("--local") ? "--local" : "--remote";
const pending = pendingAmong(
  readdirSync("migrations"),
  await askMigrations(".", place),
);

if (pending.length > 0) {
  console.error(
    `The database still waits for ${pending.join(", ")}. Once that is agreed on, run "pnpm db:migrate${place.replace("--", ":")}" in this folder.`,
  );
  process.exit(1);
}
console.log("The database has every migration.");
