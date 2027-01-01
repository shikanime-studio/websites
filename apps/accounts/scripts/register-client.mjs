#!/usr/bin/env node
// Registers an OAuth client for one of the studio apps.
//
//   node scripts/register-client.mjs \
//     --id sorties --name Sorties \
//     --redirect https://sorties.shikanime.studio/api/auth/callback/accounts \
//     --redirect http://localhost:3107/api/auth/callback/accounts \
//     --out /secure/path/sorties-client.json --local
//
// With `--uses transfert`, people can let the app send with Transfert in their
// name. `accessScopes` has all there is to allow. The app then needs the
// redirect of that permission too, which ends in
// `/api/auth/callback/accounts-transfert`.
//
// With `--own boxes`, the app can do that in its own name, with nobody signed in.
// `ownScopes` has all there is. No person is asked, so give only what it needs.
//
// With `--public`, the app is a program on someone's computer. It has no secret,
// as anybody could read it there, and proves with PKCE that it asked. It only
// signs people in, and does nothing in its own name.
//
// The provider stores only a SHA-256 hash of the secret; the plaintext is
// written once to --out so it can be installed as a Worker secret. Without
// --out, an app that is registered keeps the secret it has, and only what it
// may do and its redirects change.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import process from "node:process";
import { handlesScope, newsScope } from "@shikanime-studio/accounts-sdk/scopes";
import {
  accessApps,
  accessProviderOf,
  accessScopes,
  isAccess,
  isOwnAccess,
  ownAccessApps,
  ownScopes,
  signInScopes,
} from "@shikanime-studio/sdk/scopes";
import { siteOf } from "@shikanime-studio/sdk/site";

const args = process.argv.slice(2);
const read = (flag) => {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
};
const readAll = (flag) =>
  args.flatMap((value, index) => (value === flag ? [args[index + 1]] : []));

const clientId = read("--id");
const name = read("--name") ?? clientId;
const redirects = readAll("--redirect").filter(Boolean);
const uses = readAll("--uses");
const own = readAll("--own");
const out = read("--out");
const isPublic = args.includes("--public");
const scope = args.includes("--local") ? "--local" : "--remote";

if (!clientId || redirects.length === 0) {
  console.error(
    "usage: register-client.mjs --id <id> --name <name> --redirect <uri>... [--uses <access>...] [--own <access>...] [--out <file> | --public] [--local|--remote]",
  );
  process.exit(1);
}

for (const uri of redirects) {
  if (!URL.canParse(uri)) {
    console.error(`${uri} is no address to come back to`);
    process.exit(1);
  }
}

if (isPublic && (out || uses.length > 0 || own.length > 0)) {
  console.error("--public has no secret: leave out --out, --uses and --own");
  process.exit(1);
}

for (const access of uses) {
  if (!isAccess(access)) {
    console.error(`${access} is nothing that an app can do in another`);
    process.exit(1);
  }
  const callback = `/api/auth/callback/${accessProviderOf(access)}`;
  if (!redirects.some((uri) => new URL(uri).pathname === callback)) {
    console.error(`--uses ${access} needs a --redirect to ${callback}`);
    process.exit(1);
  }
}

for (const access of own) {
  if (!isOwnAccess(access)) {
    console.error(`${access} is nothing that an app can do in its own name`);
    process.exit(1);
  }
}

const secret = randomBytes(32).toString("base64url");
const hashed = createHash("sha256").update(secret).digest("base64url");
const now = Math.floor(Date.now() / 1000);
const postLogout = isPublic ? [] : redirects.map((uri) => new URL(uri).origin);
// Where Accounts tells the app that a session is over. A program has no address.
const sessionEnded = isPublic
  ? undefined
  : `${postLogout[0]}/api/auth/session-ended`;
const json = (value) => `'${JSON.stringify(value)}'`;
const scopes = [...signInScopes, ...uses.map((access) => accessScopes[access])];
/** What an app does in its own name, with nobody signed in. */
const scopesInOwnName = isPublic
  ? []
  : [newsScope, handlesScope, ...own.map((access) => ownScopes[access])];
const grants = [
  "authorization_code",
  "refresh_token",
  ...(isPublic ? [] : ["client_credentials"]),
];
const text = (value) => `'${String(value).replaceAll("'", "''")}'`;

/**
 * An app that others use is a resource of the provider, named by its address.
 * Its tokens are short, as an app can't tell when one is taken back.
 */
const resources = [
  ...new Set([
    ...uses.map((access) => accessApps[access]),
    ...own.map((access) => ownAccessApps[access]),
  ]),
].flatMap((app) => {
  const site = siteOf(app, undefined, scope === "--local");
  // All that this app offers: what each client may ask is said by the client.
  const allowed = json([
    ...signInScopes,
    ...Object.entries(accessScopes)
      .filter(([access]) => accessApps[access] === app)
      .map(([, name]) => name),
    ...Object.entries(ownScopes)
      .filter(([access]) => ownAccessApps[access] === app)
      .map(([, name]) => name),
  ]);
  return [
    `INSERT INTO oauth_resource (
  id, identifier, name, access_token_ttl, allowed_scopes, created_at, updated_at
) VALUES (
  ${text(site)}, ${text(site)}, ${text(app)}, 600, ${allowed}, ${now}, ${now}
)
ON CONFLICT(identifier) DO UPDATE SET
  access_token_ttl = excluded.access_token_ttl,
  allowed_scopes = excluded.allowed_scopes,
  updated_at = excluded.updated_at;`,
    `INSERT INTO oauth_client_resource (id, client_id, resource_id, created_at)
VALUES (
  ${text(`${clientId}-${app}`)}, ${text(clientId)}, ${text(site)}, ${now}
);`,
  ];
});

const change = `
UPDATE oauth_client SET
  scopes = ${json(scopes)},
  client_credentials_scopes = ${json(scopesInOwnName)},
  grant_types = ${json(grants)},
  redirect_uris = ${json(redirects)},
  post_logout_redirect_uris = ${json(postLogout)},
  backchannel_logout_uri = ${text(sessionEnded)},
  backchannel_logout_session_required = 1,
  updated_at = ${now}
WHERE client_id = ${text(clientId)};`;

/**
 * An app that has a secret would lose it, and sign nobody in any more. No app
 * may have an empty ID, so the database refuses all of the change instead.
 */
const keepsItsSecret = `,
  client_id = CASE WHEN client_secret IS NULL THEN client_id END`;

const register = `
INSERT INTO oauth_client (
  id, client_id, client_secret, disabled, skip_consent, subject_type,
  scopes, client_credentials_scopes,
  redirect_uris, post_logout_redirect_uris, created_at, updated_at, name,
  uri, application_type, token_endpoint_auth_method, grant_types,
  response_types, require_pkce, enable_end_session,
  backchannel_logout_uri, backchannel_logout_session_required
) VALUES (
  ${text(`client-${clientId}`)}, ${text(clientId)},
  ${isPublic ? "NULL" : text(hashed)}, 0, 0,
  ${text("public")}, ${json(scopes)}, ${json(scopesInOwnName)},
  ${json(redirects)}, ${json(postLogout)}, ${now}, ${now}, ${text(name)},
  ${text(`https://${clientId}.shikanime.studio`)}, ${text(isPublic ? "native" : "web")},
  ${text(isPublic ? "none" : "client_secret_post")},
  ${json(grants)}, ${json(["code"])}, ${isPublic ? 1 : 0}, 1,
  ${sessionEnded ? text(sessionEnded) : "NULL"}, ${sessionEnded ? 1 : 0}
)
ON CONFLICT(client_id) DO UPDATE SET
  client_secret = excluded.client_secret,
  scopes = excluded.scopes,
  redirect_uris = excluded.redirect_uris,
  client_credentials_scopes = excluded.client_credentials_scopes,
  grant_types = excluded.grant_types,
  enable_end_session = 1,
  post_logout_redirect_uris = excluded.post_logout_redirect_uris,
  backchannel_logout_uri = excluded.backchannel_logout_uri,
  backchannel_logout_session_required = excluded.backchannel_logout_session_required,
  updated_at = excluded.updated_at${isPublic ? keepsItsSecret : ""};`;

const sql = `
${out || isPublic ? register : change}
UPDATE oauth_client SET reference_id = 'studio'
WHERE client_id = ${text(clientId)} AND user_id IS NULL;
DELETE FROM oauth_client_resource WHERE client_id = ${text(clientId)};
${resources.join("\n")}
`.trim();

execFileSync(
  "npx",
  ["wrangler", "d1", "execute", "accounts", scope, "--command", sql],
  { stdio: "inherit" },
);

if (isPublic) {
  console.log(`registered ${clientId} (${scope}), without a secret`);
  process.exit(0);
}
if (!out) {
  console.log(`changed ${clientId} (${scope}); its secret is the same`);
  process.exit(0);
}
writeFileSync(out, JSON.stringify({ clientId, secret }, null, 2), {
  mode: 0o600,
});
console.log(`registered ${clientId} (${scope}); secret written to ${out}`);
