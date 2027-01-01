# Packages

For every folder in `packages`. Read the `AGENTS.md` of the root first, then the
`README.md` of the package, and its `AGENTS.md` if it has one.

```sh
pnpm -C packages/<package> check
pnpm -C packages/<package> lint
pnpm -C packages/<package> test
pnpm --filter "...@shikanime-studio/<package>" check   # and all that use it
```

A package has no `dev`, no `build` and no `test:e2e`, except `packages/mcp`,
which has a `build`. Apps use its TypeScript as it is. `packages/companion` is
written in Rust but for the side of the page: run `cargo clippy` and `cargo test`
there too.

## Rules for all packages

- A package never imports an app.
- It takes options, and decides nothing for the app.
- Each export has a comment that says what it is for. Docs shows it.
- Only what `exports` of its `package.json` lists can be used from outside.
- Files are called `kebab-case.ts`. Components are the exception:
  `src/components/<subject>/<Name>.tsx`.
- Look at its `eslint.config.ts`. With `packageLint`, it is written like Effect:
  no `async`, no `throw`, no `try`, no `new Promise`, no `Effect.run…`.
- A change that an app notices needs the browser tests of one app that uses it.

## Which may use which

```text
std, design, platform  <-  sdk, email, vfs  <-  <app>-sdk  <-  foundation  <-  apps
```

Never import against the arrows. `packages/std`, `packages/design` and
`packages/platform` know no other package of ours.

## Packages of an app's calls

`packages/<app>-sdk` holds the schemas, the calls and the errors, and nothing of
how they are answered. That is in `apps/<app>/src/rpc`. No React, no database,
no words for people. To change one, follow
[the skill `call-the-server`](../.agents/skills/call-the-server/SKILL.md). Check
the app itself, and every app that uses the SDK.

Everything else about writing a package is in
[the skill `write-package`](../.agents/skills/write-package/SKILL.md).
