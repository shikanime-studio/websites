# Sorties

Plan an outing with friends by intersecting their calendars: pick a place on a
map, connect Google Calendars, see the evenings the whole group is free, send
one link, then write the event.

**Live:** https://sorties.shikanime.studio (not deployed yet — see Deploy)

## Follows the studio lineage

TanStack Start (React 19) on Cloudflare Workers, D1 + Drizzle, better-auth,
Astryx components under a per-app theme, `@shikanime-studio/design` for the
page shell. One app per `apps/*`, one `wrangler.jsonc` per app.

## Why Google sign-in and not the Accounts Center

Every other studio app federates identity through `accounts.shikanime.studio`.
Sorties does not, on purpose: availability comes from Google Calendar, so the
Google consent has to be requested anyway. Routing identity through Accounts
Center first would mean a second consent for the calendar — two clicks to reach
the same grant. One consent, one click.

Consequence to respect: the `account` row carries the calendar scopes, and
`lib/session.ts` decides `calendarConnected` from `account.scope`. If the
accounts flow is ever introduced here, that check has to follow the new row.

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
pnpm test                    # slot maths self-check (no browser)
```

Dev builds enable better-auth's email/password provider so an automated pass
can become a real user without a Google consent screen. It is compiled out of
production.

## Deploy

- D1 database `sorties` — create it, then put its id in `wrangler.jsonc` and
  add it to `alchemy.run.ts` next to the other databases.
- Secrets: `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`.
- Vars: `VITE_PUBLIC_GOOGLE_CLIENT_ID`, `VITE_SITE`.
- Google OAuth client: add
  `https://sorties.shikanime.studio/api/auth/callback/google`.
- `calendar.freebusy` and `calendar.events` are **sensitive** scopes. In
  Google Cloud "testing" mode this works for up to 100 named test users. Open
  signup needs app verification, which is a follow-up, not a code change.
