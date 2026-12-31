# @shikanime-studio/flags

Feature flags, usage plans and limits for the studio apps:
[OpenFeature](https://openfeature.dev), with Cloudflare Flagship as its provider. Non-React, no
build step — the workspace consumes the TypeScript source directly.

| Entry      | Gives                                                             |
| ---------- | ----------------------------------------------------------------- |
| `.`        | the types of a registry of flags                                  |
| `./plans`  | `limits`: what each plan allows. For pages too                    |
| `./server` | `resolveFlags`, `planOf`, `limitOf`: what holds for someone       |
| `./cloudflare` | `flagshipProvider`: the flags in Cloudflare Flagship, by its binding |
| `./usage`  | `takeUse`, `usedToday`, `usages`: counting a limit by day, in D1  |
| `./pace`   | `isTooFast`: against bursts, with Cloudflare's rate limiting      |

All of it is Effects. Reading a flag or a limit never fails.

## Usage

Declare the flags an app reads next to their fallbacks, then resolve them in
one server call:

```ts
import type { BooleanFlags } from "@shikanime-studio/flags";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";

const FLAGS = {
  placePin: { key: "place-pin", fallback: true },
} satisfies BooleanFlags;

export const getFlagsFn = createServerFn().handler(async () => {
  const [{ resolveFlags }, { flags }] = await Promise.all([
    import("@shikanime-studio/flags/server"),
    import("../platform"),
  ]);
  return Effect.runPromise(
    resolveFlags({ provider: flags, flags: FLAGS }),
  );
});
```

`src/platform.ts` of the app says who has the flags. Any provider of OpenFeature
does:

```ts
export const flags = flagshipProvider(env.FLAGS);
```

Both imports are dynamic on purpose: `@cloudflare/flagship/server` and
`@openfeature/server-sdk` pull Node built-ins and `cloudflare:workers`, none of
which belong in a client bundle. Inside a server-function handler they never
are.

With `person`, a flag can be on for some people or for a plan. It is their id in
Accounts, the same in every app: `accountId` of their row in `account`, or the
`subject` that `callersOf` gives. Never send an address or a name.

## Plans and limits

A plan is a name and a number for each limit. It has no price. Everyone is on
`standard`, unless the flag `plan` says `studio` for them.

```ts
const most = yield* limitOf({
  provider: flags,
  person,
  limit: "transferBytes",
});
```

`limitOf` reads the flag of the limit, whose rules can look at `plan` and at
`targetingKey`, the person. Without that flag, or an answer, it is the number of
the table in `src/plans.ts`. So a limit needs no flag, until it has to change
without a deployment.

To add a limit, add a line to that table. To change who has what, from the root
of an app:

```sh
APP=022a4cc6-d6d3-4e4a-b8e6-0271836f3c64
# Someone on the plan studio.
wrangler flagship flags create $APP plan \
  -V standard=standard -V studio=studio --default standard \
  --rule "serve=studio; when=targetingKey in [<ID_IN_ACCOUNTS>]"
# 3 GiB behind links for that plan.
wrangler flagship flags create $APP limit-transfer-bytes \
  -V usual=536870912 -V more=3221225472 --default usual \
  --rule "serve=more; when=plan equals studio"
```

People see it in the usage page of Accounts. The app says so in `answerUsage` of
`packages/foundation`, and the words for the limit are in the messages of Accounts,
`usage.<limit>` and `usage.<limit>Hint`: without them, Accounts doesn't compile.
An app that is new there also goes in `AppUsage` and in `getUsage`.

### What everyone uses together

Some limits hold for the whole studio, whatever the plans, so that a service
stays within what it has for free. They are `studioLimits` in the same file:

```ts
const mostOfAll = yield* studioLimitOf({
  provider: flags,
  limit: "transfertBytes",
});
```

A flag with the key of the limit changes it, as for the others. Whoever is
refused by one is told so with an error of its own, `StudioFull`, since deleting
their own files may not help.

| Limit            | Most  | What is free                 |
| ---------------- | ----- | ---------------------------- |
| `transfertBytes` | 4 GB  | R2 has 10 GB, for all apps   |
| `boitesBytes`    | 5 GB  | the same 10 GB               |

A test keeps their sum at 9 GB or less. The last one is for what no limit
counts, such as uploads that stopped halfway.

### Count by day

A limit of so many a day is counted in the database of the app, which exports
`usages` from its `src/schema.ts`:

```ts
// Fails with `UsedUp` when `most` were there today.
yield* takeUse(db, { person, limit, most });
```

It is one statement, so requests at the same time don't get past it together. A
day starts at midnight UTC. The first use of a day erases that person's counts
of the days before.

### Hold up bursts

```ts
if (yield* isTooFast(env.SENDING_PACE, userId)) return yield* new TooFast();
```

The pace is in `ratelimits` of `wrangler.jsonc`, over 10 or 60 seconds, with a
`namespace_id` that no other pace of the studio has. Cloudflare counts it in each
of its places apart, and roughly: use `takeUse` for what a plan allows.

| `namespace_id` | Pace                                                 |
| -------------- | ---------------------------------------------------- |
| `1001`         | Transfert's `SENDING_PACE`: links made by one person |
| `1002`         | `PEOPLE_PACE` of every app: calls of one person      |
| `1003`         | `ADDRESS_PACE` of every app: calls from one address  |
| `1004`         | Transfert's `PASSWORD_PACE`: passwords for one link  |
| `1005`         | Support's `FEEDBACK_PACE`: new tickets of one address, answers of one person |

## Wiring an app

1. `wrangler.jsonc`: declare the binding with the studio's Flagship id. All apps
   have the same one, so that a plan holds in each of them.

   ```json
   {
     "flagship": [
       {
         "binding": "FLAGS",
         "app_id": "022a4cc6-d6d3-4e4a-b8e6-0271836f3c64",
         "remote": false
       }
     ]
   }
   ```

   `vite dev` has no flags of its own. With `remoteBindings: false` in
   `studioApp`, as in Transfert, each flag has its fallback there. With
   `"remote": true`, as in Sorties, it reads the live flags and needs a
   Cloudflare login. Wrangler itself has a local store with rules, which
   `wrangler flagship flags create --local` fills: see `plan-limits.spec.ts` of
   Transfert for a test with it.

2. Create the flag in that app (`wrangler flagship flags create`), keeping the
   key in sync with the registry.

3. Add the fallback that the app should serve when Flagship cannot answer.

## Rules

- The fallback is the outage behaviour: pick the safe value, not the new one.
- In an outage everyone has the limits of `standard`. Only refuse what is new
  then, and never delete what is over a limit.
- One provider per isolate is assumed; the first one is
  kept.
- Do not evaluate flags in the browser. Resolve them server-side and pass the
  result down, as `sorties` does with its `flagsAtom`.
