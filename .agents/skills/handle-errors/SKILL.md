---
name: handle-errors
description:
  Use when something can fail, such as a call, a file or a browser feature.
  Also when lint says that a failure is dropped, or a type says that an error
  has no words.
---

# Handle an error

1. Define it where it happens, one for each cause. An error of a call is in the
   contract.

   ```ts
   export class NameTaken extends Schema.TaggedError<NameTaken>()("NameTaken", {
     name: Schema.String,
   }) {}
   ```

2. Fail with it: `return yield* new NameTaken({ name });`. Do not `throw`.

3. Write its words in `src/i18n/messages.ts`, in `en`, `fr` and `ja`. Say what
   helps: "This name is taken. Choose another one."

4. Add it to the `Match.typeTags` of the feature:

   ```ts
   return Match.typeTags<NameTaken | Full, string>()({
     Full: () => t("project.full"),
     NameTaken: ({ name }) => t("project.nameTaken", { name }),
   });
   ```

5. Show it. After a press: `useFailure` in a toast. In place of what could not be
   read: `<NotLoaded {...unread} own={…} />` in a `Loaded`,
   or `FailureText` where trying again would not help.

| Do not write                    | Write                                         |
| ------------------------------- | --------------------------------------------- |
| `catch(() => {})`               | `Effect.ignore({ log: true })`                |
| `catch(() => [])`               | let it fail, and show `FailureText`           |
| `throw new Error("…")`          | a `Schema.TaggedError`                        |
| `console.log`, `console.error`  | `Effect.logWarning`, `Effect.logError`        |
| `"Something went wrong"`        | words for this error                          |

Copy `apps/links/src/hooks/useRefusal.ts`. `useChange` of
`packages/foundation` runs the call, and says what went wrong in a toast.

## What goes wrong

Whoever is in front of the page learns what went wrong and what helps. So an
error keeps its type from where it happens to the words on the screen.

- **Typed** — An error is a `Schema.TaggedError`, one for each thing that went
  wrong in its own way, in the type of the effect and in the `error` of its call.
  What can't happen unless the code is wrong is a defect: `Effect.orDie`
- **Words for each** — A feature has one `Match.typeTags<Refusal, string>()` with
  the words for all its errors, so a new one without words does not compile. What
  every call can meet (no connection, no answer, signed out, too fast) has its
  words in `packages/foundation`. `useFailure` and `FailureText` take both
- **What helps** — The words say what to do next: wait, sign in, choose another
  name. Only a defect is just "something went wrong", and it is logged with its
  cause
- **Nothing dropped** — No `catch(() => {})`, and no `[]` or `null` in place of
  an error. What may fail without anyone minding is
  `Effect.ignore({ log: true })`
- **Found again** — A Worker has `telemetry` of its `src/lib/telemetry.ts` in the
  layer of what answers. A defect is then logged by itself, and the rest with
  `Effect.logError` or `Effect.logWarning`: words of ours first, then the error.
  Never the name of a person, a file or a plan. Its pages tell of what breaks in
  them at `/api/failures`. See `packages/telemetry`

`packages/foundation/src/use-task.ts` is the example. `failureLint` refuses a
failure that is caught and not looked at. A workspace adds it once it follows.
