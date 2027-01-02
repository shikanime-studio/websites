# @shikanime-studio/std

General helpers that Effect and the platform don't have. It is under every other
package, so it knows nothing about our products: no React, no look, no address
of an app. Only Effect is below it.

```ts
import { Digest, FileSize } from "@shikanime-studio/std";
import { Effect } from "effect";
import { Hex } from "effect/encoding";

FileSize.format(1_258_291, "fr"); // "1,2Mo"
const print = Effect.map(Digest.sha256("contents"), Hex.encode);
```

| Module         | Gives                                                         |
| -------------- | ------------------------------------------------------------- |
| `Coordinates`  | schemas of a latitude and a longitude                         |
| `Day`          | a day of the calendar, `2027-07-08`, and its schema           |
| `Digest`       | the SHA-256 of text or bytes                                  |
| `FileSize`     | a size as people read it, in their language                   |
| `FullText`     | how much a text is about some words, in any form of them, and the part where they are |
| `NaturalOrder` | an `Order` of names, with `IMG_2` before `IMG_10`             |
| `SearchText`   | text without accents, capitals and wide digits, and its words |
| `Settings`     | what a Worker or a page is told, through the Config of Effect |
| `Signature`    | what only one server can have written, so that it keeps no copy |
| `Token`        | a secret for a link                                           |
| `Zip`          | one zip of many files, made while it is sent                  |

`@shikanime-studio/std/browser` has what needs a page:

| Module        | Gives                                                |
| ------------- | ---------------------------------------------------- |
| `BrowserLock` | one page of the site at a time, of all that are open |
| `Download`    | saves a file where downloads are kept                |

`@shikanime-studio/std/rpc` has a `make` for the contract of a service. It is
`Rpc.make` of Effect, for a call that tells the other side that something broke
on the server, and never what: that is in the log.

`@shikanime-studio/std/machine` has `make`, an atom for a state that only moves
by its events. See the skill `add-state`.

`@shikanime-studio/std/unzipped` reads a zip in a test, with Node. It trusts the
zip, so it is not for one that somebody sent.

`@shikanime-studio/std/cloned` has `cloned`, the schema of a value that goes to
a worker or another page as it is, such as a file.

`@shikanime-studio/std/web-socket` has `refusalOfSocket`, for a Worker that opens
a socket to pages of its own site only.

`@shikanime-studio/std/worker-service` has both sides of a small service in a
web worker, such as `ShootJudge` of Fade. In the worker:

```ts
const service = WorkerService.layer(Doubling).pipe(Layer.provide(handlers));
Effect.runFork(Layer.launch(service));
```

In the page, `connect` gives what asks it. The worker starts with the first
question, and goes after a minute with none, or after `rest`. It is given one
question at a time, or `atOnce`. When it breaks, the question fails with
`ServiceLost`, and the next one gets a new worker:

```ts
const ask = yield* WorkerService.connect(Doubling, { spawn });
const four = yield* ask((service) => service.double({ number: 2 }));
```

## What an app decides

A limit, a page length or a time that something is kept has a usual value, and
stands with the others of its app, in `src/lib/policy.ts`:

```ts
export const ticketPolicy = Config.all({
  mostInADay: Settings.amount("TICKETS_IN_A_DAY", 100),
  mostShown: Settings.size("TICKETS_SHOWN", 100),
  keptFor: Settings.span("TICKET_KEPT_FOR", "365 days"),
});

const policy = yield* Settings.decided(env)(ticketPolicy);
```

`amount` may be none, `size` is at least one, `span` is a time, and `share` a
part of a whole, from 0 to 1.

A variable of that name, in `vars` of `wrangler.jsonc`, changes it. One that
makes no sense is a defect with its name, and not the usual value.

## What goes in

A helper goes in once two workspaces need it, and not before. Look in Effect
first: `effect/Number` has `clamp`, `effect/encoding` has `Hex`, `Base64Url` and
`Csv`, and `@effect/platform-browser` has `Clipboard`. What is there is used from
there, and is not wrapped here.

What knows a service of ours is in `packages/sdk`, and what is seen is in
`packages/design`.
