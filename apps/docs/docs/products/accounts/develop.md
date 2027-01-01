---
position: 4
label: Develop
---

# Develop Accounts

Run Accounts on your computer, change it, and deploy it. The code is in
[`apps/accounts`](https://github.com/shikanime-studio/websites/tree/main/apps/accounts).

## Before you begin

[Set up your computer](../../contributing/get-started.md).

## Run it

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:3101
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm test:studio             # every app at once, with this Accounts behind them
pnpm pictures                # takes the pictures of three guides again
pnpm build
```

In development only, an account can be made with an email and a password. The
browser tests use that. `pnpm test:e2e` writes a `.dev.vars` with a random
secret when there is none.

To sign in to another app on your computer,
[register it](./guides/register-an-app.md#register-it-with-the-script)
in your local database.

## Settings

| Name                           | Where                | Purpose                 |
| ------------------------------ | -------------------- | ----------------------- |
| `BETTER_AUTH_SECRET`           | secret / `.dev.vars` | signs the sessions      |
| `GOOGLE_CLIENT_SECRET`         | secret / `.dev.vars` | signing in with Google  |
| `STRIPE_SECRET_KEY`            | secret / `.dev.vars` | starting payments. Only a key of the test mode works |
| `STRIPE_WEBHOOK_SECRET`        | secret / `.dev.vars` | checking what Stripe says |
| `VITE_PUBLIC_GOOGLE_CLIENT_ID` | build, optional      | another Google client   |
| `VITE_SITE`                    | build, optional      | the address of the site |

## Change a limit

How long news is kept, how many emails someone gets in a day, how long the
prompt to sign in stays away: each has a usual value and the name of a variable
in `src/lib/policy.ts`. Change the usual value there, or set the variable in
`vars` of `wrangler.jsonc`:

```jsonc
"vars": { "NEWS_KEPT_FOR": "30 days", "NEWS_EMAILS_MOST": "5" },
```

What pages follow has a name that begins with `VITE_`, and is set when the app
is built. A value that makes no sense fails what needs it, with the name of the
variable in the log. A push service refuses a header that holds for more than a
day, so `PUSH_HEADER_HOLDS_FOR` stays below that.

## Stack

| Layer     | Choice                                                           |
| --------- | ---------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind    |
| Sign-in   | better-auth: Google, One Tap, JWT, `@better-auth/oauth-provider`, `@better-auth/cimd` |
| API       | better-auth at `/api/auth`, Effect RPC at `/rpc`                 |
| Data      | D1 through Drizzle                                               |

## Source map

| Path                          | What it holds                                       |
| ----------------------------- | --------------------------------------------------- |
| `src/lib/auth.ts`             | better-auth and its plugins                         |
| `src/routes/consent.tsx`      | the question whether an app may use the account     |
| `src/lib/session-end.ts`      | ends a session for an app that someone signs out of |
| `src/routes/one-tap.tsx`      | the prompt that apps show over their page           |
| `src/routes/settings/`        | the account, for who is signed in                   |
| `src/routes/preferences.tsx`  | the settings that every app has                     |
| `src/rpc/`                    | who is signed in, and the apps with access          |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/lib/policy.ts`           | the limits and times, each with its variable        |
| `src/lib/roles.ts`            | the roles, and what each may do                     |
| `src/lib/people/`             | who can be found by name, and the API for it        |
| `src/lib/handles/`            | the one handle of a person, and the API for it      |
| `src/lib/credit/`             | what people paid ahead, and the payments at Stripe  |
| `src/lib/news.ts`             | what the apps told people, and who muted what       |
| `src/lib/push/`               | the devices that show news with no app open         |
| `src/lib/origins.ts`          | which pages of other apps may ask for it            |
| `src/lib/scopes.ts`           | what each permission means, in words                |
| `src/lib/assistants.ts`       | which assistants are let in, and reading their page |
| `src/lib/apps.ts`             | the apps listed on the pages                        |
| `src/lib/draft.ts`            | a name typed and not saved, for one tab             |
| `src/i18n/messages.ts`        | the texts in English, French and Japanese           |
| `src/schema.ts`               | the tables                                          |

## Try payments

The page `/settings/usage` has the credit. A development server can't read flags,
so it is open to everyone there. To pay with Stripe's test cards:

1. Put the secret key of a [sandbox](https://docs.stripe.com/sandboxes) in
   `.dev.vars`, as `STRIPE_SECRET_KEY`.
2. Run `stripe listen --forward-to localhost:3101/api/stripe`, and put the secret
   that it prints in `.dev.vars`, as `STRIPE_WEBHOOK_SECRET`.
3. Start `pnpm dev`, and pay with the card `4242 4242 4242 4242`.

The browser tests need no Stripe: they sign what it would say with the secret of
`.dev.vars`.

To open it to someone on the live site, once its two secrets and the migration
are there:

1. In a sandbox of Stripe, add a webhook to
   `https://accounts.shikanime.studio/api/stripe`, with snapshot events:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded` and
   `charge.refunded`.

2. Open the flag to them, as in
   [Open credit to someone](../../infrastructure/guides/change-cloud-resources.md#open-credit-to-someone).

## Known pitfalls

- An assistant signs in with a page on a public site, which a test should not
  need. `scripts/start-studio.mjs` registers a test assistant instead.
- The usage page asks each app at its `/rpc/usage`, with a token that Accounts
  signs for that one call. Its scope is in no list that an app can ask for.
- `/rpc/news` is a call that pages of other apps make with the cookies of
  Accounts. Only the studio's own origins are let in. In development Vite's own
  CORS is off, as it would answer first and let no cookies through.
- `/rpc/visitor` tells the studio's site who is signed in, and signs them out of
  every app, in the same way. The site has no accounts, no database and no client
  of its own.
  `/login?site=/fr/` leads back to that page of the site, and to no other site.
- `/rpc/session-end` ends a session for an app that someone signs out of. It asks
  for no token: only the apps of a session know its id, and nobody can guess it.
- The provider's own `/oauth2/end-session` does not work online: it asks Accounts
  for its keys at its address, and a Worker can't reach itself there.
- Handles are Better Auth's `username` plugin, without its sign-in and its open
  check of what is free. `closedHandlePaths` in `src/lib/handles/` closes both.
- A new page at the top level of an app that has pages of people needs its name
  in `reservedHandles`, in `packages/accounts-sdk`.
- The provider keeps the scopes of a token as text inside JSON. Read them with
  the schema in `src/lib/news.ts`.
- On `localhost` every port shares its cookies, so in development the apps name
  theirs after their port.
- `pnpm test:e2e` also starts Transfert on port 5173, and gives it a new secret
  in the local database.
- `pnpm pictures` starts Accounts, Sorties and Transfert, and takes the pictures
  of their guides. The people in them are made up. Look at them before you
  commit them.
- `pnpm test:studio` tests what happens between the apps: one account for all of
  them, a convention that becomes a sortie, a project that is shared and used.
  `scripts/start-studio.mjs` makes each app known to the local Accounts, and
  starts all eight, which takes up to 14 GB of memory. The stories are in
  `tests/studio`. Pull requests don't run them.
- The browser tests never reach Google: they take `test` from
  `tests/testings/without-google.ts`. A new spec does the same.
- What Better Auth says comes from its `i18n` plugin, in the language of the
  reader. Its page for failed sign-ins is only in English, so `/sign-in-failed`
  takes its place. Both are set up in `packages/foundation`.
- Better Auth's own calls check the role in `clientPrivileges`, and the calls in
  `src/rpc/` check it again. A new right goes in `src/lib/roles.ts` for both.
- Apps of the studio have `reference_id` `studio`, those of a developer have
  their `user_id`. Better Auth lets only the owner give a new secret.
- The issuer must end in `/api/auth`, or the discovery document is not found.
- The consent page sends its own query string back unchanged: the provider
  signed it.

## Deploy

Merging to `main` applies its new migrations, and then deploys it: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).
