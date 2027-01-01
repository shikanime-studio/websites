---
name: write-code
description:
  Use before writing or changing any TypeScript function in this repository.
  How to split functions, name them, and read data that comes from outside.
---

# Write a function

1. Look for one that exists: first in Effect, then in `packages/std`, then in
   `src/lib` of the app. Use it. Do not wrap it.
2. Put the new one in `src/lib/<subject>/<module>.ts`, with its test beside it.
3. Give it all it needs as arguments: the time, the database, the limits. It
   does not read a clock, the environment or a global.
4. If it only computes, write a plain function. If it waits, fails or changes
   something, return an `Effect`.
5. If a part of it can be named, make that a function above it, not exported.
6. Run `check`, `lint` and `test` of the folder.

```ts
import { Duration } from "effect";

interface Age {
  readonly now: Date;
  readonly keptFor: Duration.Duration;
}

/** Whether something is older than it may be. */
const isOver = (changedAt: Date, { now, keptFor }: Age) =>
  now.getTime() - changedAt.getTime() > Duration.toMillis(keptFor);
```

`apps/links/src/lib/links/links.ts` is a whole module to copy.

## Time

- A function takes `now` or `today`. It never asks for it. In an `Effect`, the
  time comes from `Clock`; in a component, from a hook, such as
  `apps/sorties/src/hooks/useNow.ts`.
- `new Date().toISOString().slice(0, 10)` is the day in UTC, not the day where
  someone is. Say which zone you mean: that of the event, or that of the person.
- Write lengths with `Duration`, not as a number such as `86_400_000`.
- A day without a time stays a text, `2026-12-31`. Two of them compare with `<`.

## Read what comes from outside

```ts
import { Schema } from "effect";

const Photo = Schema.Struct({
  id: Schema.NonEmptyString,
  takenOn: Schema.NullOr(Schema.String),
});
type Photo = typeof Photo.Type;

const readPhoto = Schema.decodeUnknownEffect(Photo);
```

| Do not write                      | Write                                  |
| --------------------------------- | -------------------------------------- |
| `JSON.parse(text) as Photo`       | `readPhoto(yield* …)`                  |
| `value!`                          | `Option`, or a check that changes the type |
| `any`                             | `unknown`, then a Schema               |
| `interface Photo` beside a schema | `typeof Photo.Type`                    |
| `if (a) … else if (b) … else if`  | a table, or `switch`                   |
| `isLoading`, `isSaved`, `isFailed` | one `state: "loading" \| "saved" \| "failed"` |

## What takes long to compute

What computes for longer than a frame, 16 ms on a slow phone, is not done in the
page. It goes to a web worker that is a small service: one job, a contract of its
own (`RpcGroup`), nothing shared with others.

- Start it with `connect` of `packages/std/src/worker-service.ts`. It begins with
  the first question, and ends when it is idle.
- Copy `shoot-judge-rpcs.ts`, `shoot-judge-server.ts` and `shoot-judge.ts` in
  `apps/fade/src/lib/shoot`, and `apps/fade/src/workers/shoot-judge.worker.ts`.
- Measure before you move something. Never send a `postMessage` of your own.

## Small functions

A function does one thing, and reads as a list of what it does. A part that can
be named is a function of its own, before it needs a comment.

- **Composed** — Small functions that take values and give values, put together
  with `pipe`, `map` and `Effect.gen`. What changes something, asks a server or
  a clock is at the edge, and the rest only computes
- **Named for what it gives** — `noticeOf(news)`, `listening(app, people)`. Who
  reads the caller does not have to open it
- **In the file** — A part that only one function uses stands above it, not
  exported. What a component decides goes in a hook of its own, and what it
  shows in smaller components
- **Tests too** — A property says its law in a few lines: the steps, the model
  and what is compared have names

`smallFunctionsLint` refuses a function of more than 50 lines, outside of tests.
A workspace adds it once it follows. `apps/accounts` is the example.

## One name

What has a name keeps it. `const a = b` and `export const a = b` only make who
reads look up what `a` is: use `b` itself. `names/one-name` refuses them.

- **Fine** — A copy of what changes after (`const before = page`), and a type of
  its own (`const Fallback: Icon = Square`)
- **On purpose** — The second name is an abstraction, such as what a public API
  calls it. Say why after the `eslint-disable-next-line`

## Comments

A comment says what the code cannot: why it is like that, what goes wrong
without it, in which unit a number is. What the name and the type say already is
left out. `comments/echo` refuses a comment that only has the words of the line
under it.

- **First the name** — Before you explain a line, give the thing a better name,
  or make the part a function
- **Short** — One sentence, or two. How a whole part works is in the README or in
  Docs
- **Exports of a package** — They keep their sentence, as Docs shows it. Say what
  the thing is for, not its name again

A time, a limit or an amount in the middle of a function is not explained but
moved: see [the skill `add-setting`](../add-setting/SKILL.md).

## What comes in

Data from outside is parsed once, where it comes in, into a type that says all
that was learned. From there on nobody checks it again. See
[Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/).

- **Outside** — A network, a store, a file, a worker, an address, a form, the
  environment. Also our own servers and other apps
- **Schema** — `Schema.decodeUnknownEffect` reads it, and the type is taken from
  the schema (`typeof Photo.Type`), not written a second time
- **Precise** — The type leaves out what cannot be. A text with a meaning is a
  brand (`DeviceId`), a list that is never empty is a `Schema.NonEmptyArray`,
  and states that exclude each other are a union with a `_tag`
- **No checks on the way** — A function takes the precise type. It does not take
  a `string` and look whether it is right, and there is no `isValid` that
  returns a boolean and forgets what it saw
- **No way around** — No `as`, no `any`, no `!` on what came in
