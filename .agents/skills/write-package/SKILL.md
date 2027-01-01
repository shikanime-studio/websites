---
name: write-package
description:
  Use to add or change something in packages/, or to decide whether code
  belongs in a package.
---

# Change a package

1. Find where it belongs:

   | What it is                              | Where                     |
   | --------------------------------------- | ------------------------- |
   | a general helper, needed by two folders | `packages/std`            |
   | something people see, in two apps       | `packages/design`         |
   | sign-in, header, settings, error words  | `packages/foundation`     |
   | what an app answers                     | `packages/<app>-sdk`      |
   | how apps call each other                | `packages/sdk`            |
   | what an app needs of its host | `packages/platform` |
   | lint, build and test setup              | `packages/config`         |
   | only one app needs it                   | that app, not a package   |

2. Read the `README.md` of the package.

3. Write `src/<module>.ts`, with a comment on each export, and
   `src/<module>.spec.ts` beside it.

4. Export it: `export * as Name from "./name"` in `src/index.ts`, or an entry in
   `exports` of `package.json`. Do what the package does already.

5. Update the table in its `README.md`.

6. Run `check`, `lint` and `test` in the package, then `check` in each app that
   uses it: `pnpm --filter "...@shikanime-studio/<package>" check`.

```ts
import { Effect, Schema } from "effect";

/** The contents could not be read. */
export class Unreadable extends Schema.TaggedError<Unreadable>()(
  "Unreadable",
  { cause: Schema.Defect() },
) {}

/** The text of a file. */
export const text = Effect.fn("Contents.text")((file: Blob) =>
  Effect.tryPromise({
    try: () => file.text(),
    catch: (cause) => new Unreadable({ cause }),
  }),
);
```

Copy `packages/std/src/day.ts` and `day.spec.ts` for what only computes, and
`packages/reiya-sdk/src/conventions.ts` for a service.

## Add a dependency

Ask first whether Effect, the platform or `packages/std` has it. If not:

1. Add its version to the catalog that says what it is for, in
   `pnpm-workspace.yaml`: `build`, `infra`, `lint`, `runtime`, `script`, `test`
   or
   `types`.
2. Use it as `"name": "catalog:runtime"`. Never a version, and never a bare
   `catalog:`.
3. Run `pnpm install`. Never delete `pnpm-lock.yaml`.

## Packages

A package feels native where it is used, as if the makers of that tool had
written it. One that is used in several places has an entry for each, named
after the tool, and nothing of one tool is in the entry of another.

| Used in                                    | Looks like                                                                               | Entry                      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------- |
| our own code                               | the packages of Effect, as below. `packages/plugins` is the example                      | `.`, or one by name        |
| `vite.config.ts`                           | a Vite plugin: a function with one object of options, whose plugins have a `name`        | `./vite`                   |
| `eslint.config.ts`                         | flat config: an object, or a function that takes more of them                            | `./eslint`                 |
| `vitest.config.ts`, `playwright.config.ts` | what `defineConfig` of that tool takes                                                   | `./vitest`, `./playwright` |
| a page                                     | React and Astryx: components, `use…` hooks, props with their names, `ReactNode` children | `.`, or one by name        |
| a service worker                           | the platform: events, `Request` and `Response`, and no library to download               | what registers it          |

What only computes behind such an entry still follows the rules for our own
code. Those are:

- **Modules** — A module is one concept. `index.ts` exports each under its name,
  `export * as OpenList from "./open-list"`, and nothing else. It is used as
  `OpenList.make`, and its type is `OpenList.OpenList`
- **Names** — A name does not repeat its module: `Runner.State`, not
  `RunnerState`. The usual ones are `make`, `layer` or `layerMemory` for one of
  several, `isRunner`, and `fromX` and `toX`
- **Private** — A module that others may use has nothing else in it. The rest of
  the package is in `src/internal`, in a folder per subject
- **Services** — `class Vfs extends Context.Service<Vfs, {…}>()(id)`, with the
  path as its id: `@shikanime-studio/vfs/Vfs`. `make` and `layer` stand beside
  the class, not on it. What a service needs is in its layer, not in arguments
  that are passed along
- **Functions** — What waits, fails or changes something returns an `Effect`,
  from `Effect.fn("Vfs.read")`, or `Effect.fnUntraced` where it runs often. What
  only computes is a plain function. More than two arguments are one object
- **Errors** — `Schema.TaggedError`, one for each thing that a caller can do
  something about. They are in the type of the function
- **Missing** — What a search may not find is an `Option`. `null` is only in
  what is stored or sent
- **Resources** — `Effect.acquireRelease` and a scope, not a `close` that
  someone has to remember. Values over time are a `Stream`
- **Promises** — They come in through `Effect.tryPromise`, and `Effect.run…` is
  for apps. Only what another tool calls gives it what it wants: a Vite plugin,
  a service worker, a React component
- **Comments** — Each export says in a sentence what it is for

`packageLint` checks what it can of this, in packages for our own code.

A general helper is Effect's or the platform's. One that neither has goes in
`packages/std` once two workspaces need it, and stays where it is used until
then.
