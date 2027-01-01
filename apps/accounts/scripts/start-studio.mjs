// Starts the apps of the studio with the real Accounts, for the browser tests
// of what happens between them. Without names after it, it starts them all.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { developmentSite } from "@shikanime-studio/design/ports";
import { assistantScopes } from "@shikanime-studio/sdk/assistants";
import { accessProviderOf, signInScopes } from "@shikanime-studio/sdk/scopes";

const named = process.argv.slice(2);
const wanted = (app) => named.length === 0 || named.includes(app);

/**
 * How each app that people sign in to is known to Accounts: what it may do in
 * the others, and what its server is told.
 */
const known = {
  boites: { own: ["credit"] },
  transfert: { uses: ["files"], own: ["boxes"] },
  sorties: {
    uses: ["transfert", "people", "links-sorties"],
    // Without Cloudflare's own services, which need an account there.
    env: { GOOGLE_CLIENT_SECRET: "unused", SORTIES_OFFLINE: "true" },
  },
  links: {},
  reiya: { uses: ["sorties", "sorties-plan"], prepare: ["db:seed"] },
  fade: { uses: ["files", "sorties-files", "sorties-plan", "transfert"] },
};
const clients = Object.fromEntries(
  Object.entries(known).filter(([app]) => wanted(app)),
);
const sites = ["www", "docs"].filter(wanted);

// Nothing here is a secret: it only signs the sessions of this run.
const secret = "only-for-the-browser-tests-0123456789";
// Wrangler asks before it migrates, unless nobody is there to answer.
const env = { ...process.env, CI: "true" };
// Nine servers share one machine: each has to clean up before it grows.
const { NODE_OPTIONS = "" } = process.env;
const small = `${NODE_OPTIONS} --max-old-space-size=1024`.trim();

const run = (command, args, app) =>
  execFileSync(command, args, { cwd: `../${app}`, env, stdio: "inherit" });

const folder = mkdtempSync(join(tmpdir(), "studio-clients-"));
/** Makes an app known to Accounts, and gives its secret. */
function register(app, { uses = [], own = [] }) {
  const out = join(folder, `${app}.json`);
  const callbacks = [
    "/api/auth/callback/accounts",
    ...uses.map((access) => `/api/auth/callback/${accessProviderOf(access)}`),
  ];
  const name = `${app.charAt(0).toUpperCase()}${app.slice(1)}`;
  run(
    "node",
    [
      "scripts/register-client.mjs",
      ...["--id", app, "--name", name, "--local", "--out", out],
      ...callbacks.flatMap((path) => [
        "--redirect",
        `${developmentSite(app)}${path}`,
      ]),
      ...uses.flatMap((access) => ["--uses", access]),
      ...own.flatMap((access) => ["--own", access]),
    ],
    "accounts",
  );
  return JSON.parse(readFileSync(out, "utf8")).secret;
}

/**
 * Makes an assistant known that has no page to show, as real ones do: those are
 * on the sites of their makers, which no test should need.
 */
function registerAssistant() {
  const list = (values) => `'${JSON.stringify(values)}'`;
  const sql = `
INSERT OR REPLACE INTO oauth_client (
  id, client_id, name, scopes, redirect_uris, token_endpoint_auth_method,
  grant_types, response_types, require_pkce, created_at, updated_at
) VALUES (
  'test-assistant', 'test-assistant', 'Test assistant',
  ${list([...signInScopes, ...Object.values(assistantScopes)])},
  ${list(["http://127.0.0.1/callback"])}, 'none',
  ${list(["authorization_code", "refresh_token"])}, ${list(["code"])},
  1, 0, 0
);`;
  run(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "accounts",
      "--local",
      "--command",
      sql,
    ],
    "accounts",
  );
}

/** Ends every app, with the servers that pnpm started for them. */
const stop = () => {
  process.removeAllListeners("SIGTERM");
  // Zero is the whole group of processes, this one included.
  process.kill(0, "SIGTERM");
};
process.once("SIGTERM", stop);

/** Starts an app and waits for it: together they would want the same port. */
async function start(app, more = {}) {
  const site = developmentSite(app);
  const server = spawn("pnpm", ["dev"], {
    cwd: `../${app}`,
    stdio: "inherit",
    env: { ...env, NODE_OPTIONS: small, VITE_SITE: site, ...more },
  });
  // The tests need all of them.
  server.on("exit", stop);
  for (;;) {
    const answer = await fetch(site, { redirect: "manual" }).catch(() => null);
    if (answer) return;
    await sleep(200);
  }
}

run("node", ["scripts/ensure-dev-vars.mjs"], "accounts");
run("pnpm", ["db:migrate:local"], "accounts");
const secrets = Object.fromEntries(
  Object.entries(clients).map(([app, client]) => [app, register(app, client)]),
);
rmSync(folder, { recursive: true });
registerAssistant();

for (const app of sites) await start(app);
for (const [app, client] of Object.entries(clients)) {
  run("pnpm", ["db:migrate:local"], app);
  for (const script of client.prepare ?? []) run("pnpm", [script], app);
  await start(app, {
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    ACCOUNTS_CLIENT_SECRET: secrets[app],
    BETTER_AUTH_SECRET: secret,
    ...client.env,
  });
}
// The last one, as the tests begin once it answers.
await start("accounts");
