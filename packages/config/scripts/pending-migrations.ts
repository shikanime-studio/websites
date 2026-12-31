#!/usr/bin/env node
// Fails when the live database of an app still waits for a migration, so that
// code which needs it isn't deployed before it. It only reads, and never applies
// one. Run it in the folder of the app, with `pnpm db:pending`, and with `--local`
// for the database on this computer.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import process from "node:process";
import {
  appliedIn,
  askApplied,
  pendingAmong,
} from "../src/pending-migrations.ts";

const place = process.argv.includes("--local") ? "--local" : "--remote";

/** Fails when Wrangler does: an unknown state is no reason to deploy. */
const askDatabase = () =>
  execFileSync(
    "wrangler",
    ["d1", "execute", "DB", place, "--json", "--command", askApplied],
    // Wrangler prints its errors as JSON, on stdout.
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );

const pending = pendingAmong(
  readdirSync("migrations"),
  appliedIn(askDatabase()),
);

if (pending.length > 0) {
  console.error(
    `The database still waits for ${pending.join(", ")}. Once that is agreed on, run "pnpm db:migrate${place.replace("--", ":")}" in this folder, and deploy again.`,
  );
  process.exit(1);
}
console.log("The database has every migration.");
