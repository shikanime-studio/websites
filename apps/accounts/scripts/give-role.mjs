#!/usr/bin/env node
// Gives someone a role in Accounts. The page for that is only open to admins,
// so this is how the first one is made. They must have signed in once.
//
//   node scripts/give-role.mjs --email someone@example.com --role admin --local
//
// Without --local it changes the live database.
import { execFileSync } from "node:child_process";
import process from "node:process";
import { parseArgs } from "node:util";
import { roles } from "../src/lib/roles.ts";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    role: { type: "string" },
    local: { type: "boolean", default: false },
  },
});
const { email, role, local } = values;

if (!email || !role || !Object.hasOwn(roles, role)) {
  console.error(
    `usage: give-role.mjs --email <email> --role <${Object.keys(roles).join("|")}> [--local]`,
  );
  process.exit(1);
}

const text = (value) => `'${value.replaceAll("'", "''")}'`;
const answer = execFileSync(
  "npx",
  [
    ...["wrangler", "d1", "execute", "accounts", "--json"],
    local ? "--local" : "--remote",
    "--command",
    `UPDATE user SET role = ${text(role)} WHERE email = ${text(email.toLowerCase())} RETURNING id`,
  ],
  { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] },
);
const changed = JSON.parse(answer).flatMap(({ results }) => results);
if (changed.length === 0) {
  console.error(`nobody has signed in as ${email}`);
  process.exit(1);
}
console.log(`${email} is now: ${role}`);
