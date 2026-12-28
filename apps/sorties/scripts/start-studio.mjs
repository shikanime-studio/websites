// Starts Sorties with the apps it needs, for the browser tests: Accounts, where
// people sign in, and Transfert, which sends the files of a sortie and
// keeps its folder.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { developmentSite } from "@shikanime-studio/design/ports";

const accounts = developmentSite("accounts");
const sorties = developmentSite("sorties");
const transfert = developmentSite("transfert");

// What is meant for Sorties alone stays out of the others.
const {
  ACCOUNTS_CLIENT_SECRET: _secret,
  BETTER_AUTH_SECRET,
  CLOUDFLARE_INCLUDE_PROCESS_ENV: _include,
  GOOGLE_CLIENT_SECRET: _google,
  VITE_SITE: _site,
  ...shared
} = process.env;
// Wrangler asks before it migrates, unless nobody is there to answer.
const env = { ...shared, CI: "true" };

const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, env, stdio: "inherit" });

const folder = mkdtempSync(join(tmpdir(), "sorties-clients-"));
/** Makes an app known to Accounts, and gives its secret. */
function register(id, site, providers, more = []) {
  const out = join(folder, `${id}.json`);
  const redirects = providers.flatMap((provider) => [
    "--redirect",
    `${site}/api/auth/callback/${provider}`,
  ]);
  run(
    "node",
    [
      "scripts/register-client.mjs",
      ...["--id", id, "--local", "--out", out],
      ...redirects,
      ...more,
    ],
    "../accounts",
  );
  return JSON.parse(readFileSync(out, "utf8")).secret;
}

run("node", ["scripts/ensure-dev-vars.mjs"], "../accounts");
for (const app of ["../accounts", "../transfert", "."]) {
  run("pnpm", ["db:migrate:local"], app);
}
const secrets = {
  sorties: register(
    "sorties",
    sorties,
    [
      "accounts",
      accessProviderOf("transfert"),
      accessProviderOf("project-making"),
      accessProviderOf("people"),
    ],
    [
      ...["--name", "Sorties"],
      ...["--uses", "transfert", "--uses", "project-making"],
      ...["--uses", "people"],
    ],
  ),
  transfert: register(
    "transfert",
    transfert,
    ["accounts", accessProviderOf("projects")],
    ["--name", "Transfert", "--uses", "projects"],
  ),
};
rmSync(folder, { recursive: true });

const servers = [];
const stop = (signal) => {
  for (const server of servers) server.kill(signal);
};
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(signal));
}

/** Starts an app and waits for it: together they would want the same port. */
async function start(cwd, site, own) {
  const server = spawn("pnpm", ["dev"], {
    cwd,
    stdio: "inherit",
    env: { ...env, VITE_SITE: site, ...own },
  });
  servers.push(server);
  server.on("exit", (code) => {
    stop("SIGTERM");
    process.exit(code ?? 0);
  });
  for (;;) {
    const answer = await fetch(site).catch(() => null);
    if (answer) return;
    await sleep(200);
  }
}

const client = (secret) => ({
  CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
  BETTER_AUTH_SECRET,
  ACCOUNTS_CLIENT_SECRET: secret,
});
await start("../accounts", accounts);
await start("../transfert", transfert, client(secrets.transfert));
await start(".", sorties, {
  ...client(secrets.sorties),
  GOOGLE_CLIENT_SECRET: "unused",
});
