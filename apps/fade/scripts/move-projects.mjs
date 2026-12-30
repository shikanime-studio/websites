#!/usr/bin/env node
// Copies the projects that were in Accounts to Fade, with the same ids.
//
//   node scripts/move-projects.mjs           counts, and changes nothing
//   node scripts/move-projects.mjs --copy    copies, then checks
//   node scripts/move-projects.mjs --check   checks that everything arrived
//
// With --local it is about the databases on this computer. It only ever reads
// the databases of the other apps, and leaves alone what Fade has already. It
// prints how many there are and their ids, never a name or an address.
//
// Copy before Transfert is published. It deletes the files of a project that
// its owner has no more, and asks Fade which those are.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Schema } from "effect";
import * as Moving from "../src/lib/sharing/moving-projects.ts";

const { values } = parseArgs({
  options: {
    copy: { type: "boolean", default: false },
    check: { type: "boolean", default: false },
    local: { type: "boolean", default: false },
  },
});

/** Runs wrangler in the app whose database it is. */
const execute = (app, ...args) =>
  execFileSync(
    "npx",
    [
      ...["wrangler", "d1", "execute", app, "--json", "--yes"],
      values.local ? "--local" : "--remote",
      ...args,
    ],
    {
      cwd: fileURLToPath(new URL(`../../${app}`, import.meta.url)),
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );

const read = (app, sql, row) => {
  const Answer = Schema.Tuple([
    Schema.Struct({
      success: Schema.Literal(true),
      results: Schema.Array(row),
    }),
  ]);
  const answer = JSON.parse(execute(app, "--command", sql));
  return Schema.decodeUnknownSync(Answer)(answer)[0].results;
};

const readProjects = (app, from) => ({
  projects: read(app, from.projects, Moving.Project),
  members: read(app, from.members, Moving.Member),
  invitations: read(app, from.invitations, Moving.Invitation),
});

const count = (title, { projects, members, invitations }) =>
  console.log(
    `${title}: ${projects.length} projects, ${members.length} people in them, ${invitations.length} open invitations`,
  );
const list = (title, ids) => {
  console.log(`${title}: ${ids.length}`);
  for (const id of ids) console.log(`  ${id}`);
};

const there = readProjects("accounts", Moving.fromAccounts);
const known = read("fade", Moving.fromFade.known, Moving.Known);
const { left, ...expected } = Moving.forFade(there, known);

count("in Accounts", there);
count("in Fade", readProjects("fade", Moving.fromFade));
list("invitations that have to be sent again", left);

if (values.copy) {
  const statements = Moving.statementsFor(expected);
  const folder = mkdtempSync(join(tmpdir(), "move-projects-"));
  try {
    const file = join(folder, "projects.sql");
    writeFileSync(file, statements.join("\n"), { mode: 0o600 });
    if (statements.length > 0) execute("fade", "--file", file);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (values.copy || values.check) {
  const here = readProjects("fade", Moving.fromFade);
  const missing = Moving.missingIn(here, expected);
  count("now in Fade", here);
  list("not in Fade as it was in Accounts", missing);
  const files = [
    ["Transfert", read("transfert", Moving.fromTransfert, Moving.Named)],
    ["Sorties", read("sorties", Moving.fromSorties, Moving.Named)],
  ].map(([app, named]) => {
    const lost = Moving.withoutProject(named, here);
    list(`projects that ${app} names and Fade does not have`, lost);
    return lost;
  });
  if (missing.length > 0 || files.flat().length > 0) process.exitCode = 1;
}
