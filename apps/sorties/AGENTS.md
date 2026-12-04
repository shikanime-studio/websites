# Sorties

Plan an outing with friends by intersecting their calendars: pick a place on a
map, connect Google Calendars, see the evenings the whole group is free, send
one link, then write the event.

**Live:** https://sorties.shikanime.studio (not deployed yet — see Deploy)

## Follows the studio lineage

TanStack Start (React 19) on Cloudflare Workers, D1 + Drizzle, better-auth,
Astryx components under a per-app theme, `@shikanime-studio/design` for the
page shell. One app per `apps/*`, one `wrangler.jsonc` per app.

## Identity is the Accounts Center; Google is a capability

Two providers, deliberately different in kind:

- `accounts` — who you are. OIDC through `accounts.shikanime.studio`, client
  id `sorties`, PKCE, exactly as hikari and reiya do it. This is the only
  sign-in path.
- `google` — a grant, not an identity. Linked _after_ sign-in through
  `authClient.linkSocial({ provider: "google", scopes: [...] })`, purely to
  read free/busy and write the final event.

Three consequences to keep in mind:

1. **`disableSignUp: true` on Google is load-bearing.** Linking a calendar must
   never mint a second user row. If it did, a person's sorties would split
   across two identities with no way to notice.
2. `lib/session.ts` reads `calendarConnected` from the **google** account row's
   `scope`, not from the session. Signing in and being able to read a calendar
   are independent facts, and the UI has to treat them that way.
3. A user can be perfectly signed in with no calendar at all. That state is
   painted as _unknown_, never as free — see below.

`ACCOUNTS_SITE` defaults to the deployed Accounts Center even in development,
because OIDC discovery is fetched on cold start and a missing local IdP takes
the whole `accounts` provider down with "network connection lost". Override
with `VITE_ACCOUNTS_SITE=http://localhost:3101` only when working on accounts
itself.

## The product rule: least clicks

- Organizer: name → place → window → share. Four decisions, one screen.
- Guest: one tap on Google, and their availability appears by itself.
- Everyone: one click from a chosen window to a real calendar event.

Anything that adds a step without removing two is a regression, even if it is
a nicer step.

## Availability is free/busy only

`calendar.freebusy` + `calendar.events`. Event titles, guests and descriptions
never leave Google. The cache in `sortie_busy` holds intervals, nothing else.
This is a privacy promise the design depends on; breaking it breaks the app's
reason to exist.

## Three availability states, never conflated

`lib/service.ts` sets `ParticipantView.availability`:

- `google` — read from their calendar.
- `sample` — an invitee who has not joined yet. Deterministic placeholder in
  `lib/demo.ts`, so the planner can be walked end to end before anyone signs
  in. Labelled "invited" in the roster.
- `unknown` — joined, but no grant or no successful read. **Not free.**
  Excluded from the grid maths and labelled "no calendar".

Painting an unknown row green would be the single worst bug this app can ship.

## The grid is a heat map, not a schedule

Earlier drafts drew a half-hour tick per person per day. At fourteen days that
is a barcode. The grid is transposed instead: days across, hours down, tint =
how many people are free. Read `src/components/AvailabilityGrid.tsx` before
changing it — the alignment rule (`trimmedHours`, hour-of-day offsets) exists
because today arrives partially spent and a naive column shift breaks every
row below it.

## Develop

```sh
pnpm install                 # from the repo root
pnpm dev -- --port 3103      # accounts/hikari expect 3103+; keep sorties at 3103
pnpm db:migrate:local        # apply D1 migrations to local state
pnpm check                   # tsc --noEmit
pnpm lint                    # eslint
pnpm test                    # unit + component (Vitest, jsdom)
pnpm test:e2e                # browser story (Playwright, starts its own server)
```

## Test layers, and why they do not overlap

Three layers, each answering a different question. Adding a test to the wrong
layer is how a suite becomes slow and still misses the bug.

| Layer     | Command                                   | Question it answers                                                                                                   |
| --------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Unit      | `pnpm test` → `src/lib/*.test.ts`         | Is the slot maths right? DST, boundaries, ranking, invites, token shape.                                              |
| Component | `pnpm test` → `src/components/*.test.tsx` | Does the markup encode the right decisions? Heat-map levels, the three calendar states, which words each button uses. |
| Browser   | `pnpm test:e2e`                           | Would a person actually get through it? Sign-in redirects, join, persistence, 390px.                                  |

Rules that keep them honest:

- **No server in the unit and component layers.** Vitest runs in jsdom with no
  D1 and no network. If a test needs data, it builds it with `buildGrid`, which
  is why that function takes its `people` as an argument.
- **The browser layer owns every click.** A component test may assert that a
  button says "Connect Google Calendar"; only Playwright may assert that
  pressing it starts a Google grant.
- **Both layers stay green together.** They caught different bugs: the unit
  layer found the `trimmedHours` off-by-one on a partially elapsed day, the
  component layer found that the studio mark's "S" joined the button's
  accessible name and a screen reader announced "S Continue with Shikanime
  Studio".

Dev builds enable better-auth's email/password provider so an automated pass
can become a real user without a Google consent screen. It is compiled out of
production.

## Deploy

- D1 database `sorties` — create it, then put its id in `wrangler.jsonc` and
  add it to `alchemy.run.ts` next to the other databases.
- Secrets: `BETTER_AUTH_SECRET`, `ACCOUNTS_CLIENT_SECRET`,
  `GOOGLE_CLIENT_SECRET`.
- Register the OAuth client on the Accounts Center (its
  `scripts/register-client.mjs`), redirect
  `https://sorties.shikanime.studio/api/auth/oauth2/callback/accounts`.
- Vars: `VITE_PUBLIC_GOOGLE_CLIENT_ID`, `VITE_SITE`.
- Google OAuth client: add
  `https://sorties.shikanime.studio/api/auth/callback/google` (this is the
  link-social callback, not a sign-in callback).
- `calendar.freebusy` and `calendar.events` are **sensitive** scopes. In
  Google Cloud "testing" mode this works for up to 100 named test users. Open
  signup needs app verification, which is a follow-up, not a code change.
