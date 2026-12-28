// Starts Transfert as a client of the local Accounts, for the browser tests.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

const app = "http://localhost:5173";
const run = (command, args) =>
  execFileSync(command, args, {
    stdio: "inherit",
    // Wrangler asks before it migrates, unless nobody is there to answer.
    env: { ...process.env, CI: "true" },
  });

const folder = mkdtempSync(join(tmpdir(), "accounts-client-"));
const out = join(folder, "transfert.json");
run("pnpm", ["db:migrate:local"]);
run("node", [
  "scripts/register-client.mjs",
  ...["--id", "transfert", "--name", "Transfert", "--local", "--out", out],
  ...["--redirect", `${app}/api/auth/callback/accounts`],
  // It has the folders of projects, which Accounts tells it about.
  ...["--redirect", `${app}/api/auth/callback/accounts-projects`],
  ...["--uses", "projects"],
]);
const { secret } = JSON.parse(readFileSync(out, "utf8"));
rmSync(folder, { recursive: true });

run("pnpm", ["--dir", "../transfert", "db:migrate:local"]);
const server = spawn("pnpm", ["dev"], {
  cwd: "../transfert",
  stdio: "inherit",
  env: {
    ...process.env,
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    // Not a secret: it only signs the sessions of this run.
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
    ACCOUNTS_CLIENT_SECRET: secret,
    VITE_SITE: app,
    VITE_ACCOUNTS_SITE: "http://localhost:3101",
    // Whose projects have a folder. The same as in the browser tests.
    DRIVE_OWNERS: "project-owner@example.test",
  },
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
server.on("exit", (code) => process.exit(code ?? 0));
