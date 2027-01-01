---
name: add-setting
description:
  Use for any number, time, limit, address, secret or environment variable, to
  decide where it stands and how code reads it. Also for flags and settings of
  a person.
---

# Add a setting or a limit

First ask who decides it, then follow that line of the table in
[What an app decides](#what-an-app-decides).

**A limit or a time of the app** goes in `src/lib/policy.ts`:

```ts
import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

export const pagePolicy = Config.all({
  /** How many links one page has. */
  mostLinks: Settings.size("PAGE_LINKS_MOST", 50),
  /** How long what Sorties said is shown before it is asked again. */
  sortieKnownFor: Settings.span("PAGE_SORTIE_KNOWN_FOR", "5 minutes"),
});

export type PagePolicy = Config.Success<typeof pagePolicy>;
```

`src/rpc` reads it with `Settings.decided(told)(pagePolicy)`, and hands it on.
`told` is what the Worker is told, from `src/platform.ts`. An app without that
file takes `env` of `cloudflare:workers` in its place. The function takes it as
an option:

```ts
export const addLink = (
  userId: string,
  written: Written,
  { mostLinks, now }: Doing & Pick<PagePolicy, "mostLinks">,
) => …
```

**A secret** goes in `src/lib/secrets.ts`, as `Config.Redacted("NAME")`, and in
the table "Settings" of `apps/docs/docs/products/<app>/develop.md`. Its value goes
in `.dev.vars` on your computer, which Git ignores. Never commit a value.

**An address, or what the page needs too** goes in `src/lib/config.ts`, from a
variable that begins with `VITE_`. Everybody can read those: never a secret.

**On or off, or a plan** is a flag: see `packages/flags/README.md`.

**A choice of the person** goes in the settings page: see "One settings page" in
`packages/design/README.md`.

Studio services are on free plans. Ask before you raise a limit that Cloudflare
or Google bills, or add a service that costs money.

## Settings and secrets

What an app is told where it runs is read through the `Config` of Effect, once,
and checked there:

- **`src/lib/config.ts`** — What the build knows, from `import.meta.env`: the
  addresses of the apps, with `siteConfig`
- **`src/lib/secrets.ts`** — What only the Worker knows, from `env`. A secret is
  a `Redacted`, so that no log shows it, and is opened only where it is used
- **When it is needed** — A secret is a `Setting`, an Effect: a missing one fails
  what needs it, with its name, and not the start of the Worker
- **What is bound** — A database, a bucket or a limiter is no setting, and comes
  from `env` as it is, in `src/platform.ts`

Lint refuses `import.meta.env.VITE_…`, `env.…_SECRET` and `process.env`
elsewhere. The pages of shikanime.studio have no Effect, and leave it out to
stay small.

## Where an app runs

One file of an app knows that Cloudflare runs it: `src/platform.ts`. It has all
that comes from `cloudflare:workers` and the bindings of `wrangler.jsonc`, under
names that say what each is for: `openDatabase`, `paces.people`. The rest of
the app takes them from there, and names no host.

- **It decides nothing** — It only hands on. What is done with a database or a
  limiter stays in `src/lib` and `src/rpc`
- **`told`** — What the Worker is told, which `Settings` reads. Nothing else
  looks into it

`platformLint` refuses the host in other files. An app adds it once it follows.
`apps/links` is the example.

## What an app decides

No function has a number, a time or an address in it that someone could want
otherwise. It takes it as an option, and who calls it hands on what was decided
in one place. Which place depends on who decides:

| Who decides                         | Where it stands                                                         |
| ----------------------------------- | ----------------------------------------------------------------------- |
| the person                          | their settings, with a usual value (`user_settings`, or on the device)   |
| the studio, for a plan or at once   | a flag: `packages/flags`, with its limits                               |
| the app: a limit, a time, a length  | `src/lib/policy.ts`, one `Config` for each subject                      |
| where it runs                       | `src/lib/config.ts` and `src/lib/secrets.ts`, as above                  |
| nobody ahead of time, or it grows   | a table of the database                                                 |

- **With a schema** — `Settings.amount`, `size`, `span` and `share` of
  `packages/std` read it, or a schema of its own. A wrong one is a defect with
  its name, and never the usual value in silence
- **A page and its Worker** — What both follow has a variable of the build,
  `VITE_…`, and is read in `src/lib/config.ts`, so that they never differ
- **At the edge** — `src/rpc` reads the policy with `Settings.decided(told)`,
  and gives each function what it needs of it:
  `addLink(userId, written, { now, site, mostLinks })`. Below it nobody reads
  a policy, so a test hands in generated ones
- **A package** — Takes options and decides nothing for the app. The usual
  values of those that can be left out are together in its `src/usual.ts`
- **Facts stay** — What nobody can choose is a named constant beside its use: a
  number of a file format, the radius of the earth, what a contract allows

`choicesLint` refuses a time, a size that is worked out and a number of rows
where they are used. Every app and package has it in its
`eslint.config.ts`, and a new one adds it. `apps/links` is the
example.
