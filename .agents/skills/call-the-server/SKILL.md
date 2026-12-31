---
name: call-the-server
description:
  Use to add or change something that a page asks its server, or that one
  app asks another (Effect RPC, packages/<app>-sdk, src/rpc).
---

# Add a call to the server

Work in this order. Links is the example.

1. **Contract** — `packages/<app>-sdk/src/contract.ts`: the schemas, an error for
   each way to be refused, and `Rpc.make`.

   ```ts
   export class NoLink extends Schema.TaggedError<NoLink>()("NoLink", {}) {}

   Rpc.make("changeLink", {
     payload: { id: LinkId, ...WrittenLink.fields },
     error: Schema.Union([AlreadyThere, NoLink]),
   }),
   ```

2. **Work** — `src/lib/<subject>/<module>.ts` of the app: a function that takes
   the database, the input and an object of options, and returns an `Effect`.

3. **Test** — `<module>.spec.ts` beside it, on `openDatabase()` of
   `src/testings/database.ts`.

4. **Handler** — `src/rpc/handlers.ts`: reads who asks, the time and the policy,
   and calls the function. No SQL and no rules here.

   ```ts
   changeLink: (written) =>
     Effect.gen(function* () {
       const { id } = yield* CurrentUser;
       // `doing` reads the time and the policy.
       yield* changeLink(id, written, yield* doing);
     }),
   ```

5. **Client** — `src/rpc/client.ts`: an atom.

   ```ts
   export const changeLinkAtom = Client.mutation("changeLink");
   ```

6. **Component** — reads with `useAtomValue`, changes with
   `useAtomSet(…, { mode: "promiseExit" })`, as
   `apps/links/src/components/own-page/RemoveLink.tsx` does.

7. **Words for each new error** — in every language: see the skill
   `handle-errors`. The app does not compile without them.

Then run `check`, `lint` and `test` in both folders, the SDK and the app.

- The server decides who may do it. A button that is hidden protects nothing.
- Never `fetch` your own server, and never send a `postMessage` of your own.
- `src/rpc/client.ts` never imports `./server` at its top: the server would end
  up in the browser.
- D1 takes 100 values in one statement. Split longer lists.

## The SDK of an app

What an app answers is in `packages/<app>-sdk`, so that nobody writes a contract
a second time, or imports an app to call it. All have the same shape:

- **`./contract`** — What the pages of the app ask its server, as one group with
  the name of the app: `ReiyaRpcs`
- **`./<subject>`** — What other apps may ask, one entry for each subject. It has
  the schemas, the errors, the calls (`ConventionRpcs`), and a service with a
  `layer` that takes the `site` to ask: `Conventions`
- **Less for others** — Another app is published on another day. Its entry has
  the fields that others need, and the page's contract spreads them and adds its
  own
- **Below the apps** — An SDK imports Effect, `packages/std`, `packages/sdk`,
  the SDKs of other apps, `packages/vfs` for files, `packages/email` for its
  addresses, and the lists of languages and ports of `packages/design`. It has
  no React, no database, no words for people, and nothing of an app or of
  `packages/foundation`
- **How it is answered** — Stays in the app, in `src/rpc`

`packages/reiya-sdk` is the example.
