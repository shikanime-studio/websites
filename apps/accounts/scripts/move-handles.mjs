#!/usr/bin/env node
// Gives the photographers of Sorties the handle of their page in Accounts, so
// that its address stays the same. To run once, after the migration of
// Accounts that adds handles, and before Sorties is published without its own.
//
//   node scripts/move-handles.mjs            shows what it would do
//   node scripts/move-handles.mjs --write    does it
//
// Without --local it reads and changes the live databases.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { HandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { Schema } from "effect";
import { moveOf } from "../src/lib/handles/move.ts";

const { values } = parseArgs({
  options: {
    write: { type: "boolean", default: false },
    local: { type: "boolean", default: false },
  },
});

/** The rows that a statement gives, in the database of an app. */
function ask(app, sql, row) {
  const answer = execFileSync(
    "npx",
    [
      ...["wrangler", "d1", "execute", app, "--json"],
      values.local ? "--local" : "--remote",
      "--command",
      sql,
    ],
    {
      cwd: new URL(`../../${app}`, import.meta.url),
      encoding: "utf8",
      stdio: ["inherit", "pipe", "inherit"],
    },
  );
  const Answer = Schema.fromJsonString(
    Schema.Array(Schema.Struct({ results: Schema.Array(row) })),
  );
  return Schema.decodeUnknownSync(Answer)(answer).flatMap(
    ({ results }) => results,
  );
}

const text = (value) => `'${value.replaceAll("'", "''")}'`;

const [{ handle: column } = {}] = ask(
  "sorties",
  `SELECT name AS handle FROM pragma_table_info('photographer_profile')
   WHERE name IN ('slug', 'handle')`,
  Schema.Struct({ handle: Schema.Literals(["slug", "handle"]) }),
);
const pages = ask(
  "sorties",
  `SELECT profile.${column} AS handle, account.account_id AS person, user.email
   FROM photographer_profile AS profile
   INNER JOIN user ON user.id = profile.user_id
   LEFT JOIN account
     ON account.user_id = user.id AND account.provider_id = 'accounts'
   WHERE profile.${column} IS NOT NULL`,
  Schema.Struct({
    handle: HandleSchema,
    person: Schema.NullOr(Schema.String),
    email: Schema.String,
  }),
);
const people = ask(
  "accounts",
  "SELECT id, email, username FROM user",
  Schema.Struct({
    id: Schema.String,
    email: Schema.String,
    username: Schema.NullOr(Schema.String),
  }),
);

const { given, left } = moveOf(pages, people);
for (const { handle } of given) console.log(`goes to Accounts: ${handle}`);
for (const { handle, why } of left) console.log(`stays (${why}): ${handle}`);
if (given.length === 0) console.log("nothing to move");
else if (values.write) {
  ask(
    "accounts",
    given
      .map(
        ({ id, handle }) =>
          `UPDATE user SET username = ${text(handle)} WHERE id = ${text(id)} AND username IS NULL`,
      )
      .join("; "),
    Schema.Unknown,
  );
  console.log(`moved ${given.length}`);
} else console.log("run it again with --write to do this");
