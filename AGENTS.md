# Websites

The apps and sites of Shikanime Studio: one pnpm workspace, in TypeScript, on
React, TanStack Start, Effect and Cloudflare Workers.

This file is short on purpose. Read all of it. Then read the `AGENTS.md` of the
folder that you change, and the skill for your task.

## Do this for every task

1. Find the folder in [Where things are](#where-things-are).
2. Read `apps/AGENTS.md` or `packages/AGENTS.md`, then the `AGENTS.md` in the
   folder itself, if it has one.
3. Read the skill for the task, in [Skills](#skills).
4. Find code that already does something like it, and copy its shape.
5. Make the smallest change that does the task. Leave the rest as it is.
6. Run `check`, `lint` and `test` in each folder that you changed.
7. Finish with [the skill `finish-change`](.claude/skills/finish-change/SKILL.md).

If you are not sure what is asked, or a check still fails after three tries, stop
and say so. Never guess the name of a function, an option or a file: search for
it with `git grep`.

## Commands

Run them from the root. Put any app or package after `-C`.

```sh
pnpm install                     # once, and after package.json changed
pnpm -C apps/support dev         # start an app
pnpm -C apps/support check       # types
pnpm -C apps/support lint        # rules. lint:fix repairs some
pnpm -C apps/support test        # unit tests
pnpm -C apps/support test:e2e    # browser tests, apps only
pnpm -C apps/support build       # also writes src/routeTree.gen.ts
nix fmt                          # formats everything
```

With Nix, `nix develop` or `direnv allow` brings the tools.

## Where things are

| Folder           | What                                                       |
| ---------------- | ---------------------------------------------------------- |
| `apps/accounts`  | sign-in, profile and notifications of every app            |
| `apps/boites`    | keeps people's files                                       |
| `apps/docs`      | technical documentation, and the design system             |
| `apps/fade`      | photo editor                                               |
| `apps/hakurei`   | site of the game Hakurei, with a look of its own           |
| `apps/links`     | everyone's own page of links                               |
| `apps/reiya`     | merch, artists and conventions                             |
| `apps/sorties`   | going out together, planned on one link                    |
| `apps/support`   | feedback and tickets. The example to copy from             |
| `apps/transfert` | sends files with a link that expires                       |
| `apps/www`       | the studio's site, `shikanime.studio`                      |
| `packages`       | what apps share. `README.md` lists them                    |
| `pkgs/tests`     | the tests, as Nix packages                                 |
| `alchemy.run.ts`, `infra` | sets up Cloudflare. Leave it, unless asked        |

## Skills

A skill is a Markdown file with steps, examples and rules. Open it before you
start.

| Task                                          | Read                              |
| --------------------------------------------- | --------------------------------- |
| write any function                            | [write-code](.claude/skills/write-code/SKILL.md) |
| add or change a page, or its address          | [add-page](.claude/skills/add-page/SKILL.md) |
| add or change a component, a hook, a style    | [add-component](.claude/skills/add-component/SKILL.md) |
| hold a state: sending, saving, waiting        | [add-state](.claude/skills/add-state/SKILL.md) |
| ask the server something                      | [call-the-server](.claude/skills/call-the-server/SKILL.md) |
| add or change a table                         | [change-database](.claude/skills/change-database/SKILL.md) |
| add a limit, a time, a secret, a variable     | [add-setting](.claude/skills/add-setting/SKILL.md) |
| something can fail                            | [handle-errors](.claude/skills/handle-errors/SKILL.md) |
| write or repair a test                        | [write-tests](.claude/skills/write-tests/SKILL.md) |
| change a package, or add a dependency         | [write-package](.claude/skills/write-package/SKILL.md) |
| tell people what is new in an app             | [whats-new](.claude/skills/whats-new/SKILL.md) |
| check, commit, open a pull request            | [finish-change](.claude/skills/finish-change/SKILL.md) |

## Always

- **Read data from outside with a Schema** of Effect: a network, a store, a file,
  an address. No `as`, no `any`, no `!`.
- **Put words in `src/i18n`**, in English, French and Japanese. "Ask" is for the
  assistant only, and it is never called "AI".
- **Give each error a type**, and words that say what helps.
- **Take numbers, times and limits as options.** The app decides them in
  `src/lib/policy.ts`.
- **Write small functions**, of 50 lines at most, that do one thing.
- **Put a test beside the module**, with values from fast-check.
- **Make it work at 320 pixels wide**, with a finger, with a keyboard and with a
  screen reader.
- **Grey what can't be used**, and say why. Do not hide it.
- **Change the docs** in the same pull request as the code.

## Never

- Never edit what a tool writes: `src/routeTree.gen.ts`,
  `src/worker-configuration.d.ts`, `migrations/meta`,
  `packages/design/src/theme/studio.css`, `packages/design/src/theme/studio.js`.
- Never delete `pnpm-lock.yaml`. Use `pnpm install --no-frozen-lockfile`.
- Never turn off a lint rule, or skip or weaken a test, to get past it.
- Never touch the live site or its data: no `deploy`, no `upload`, no
  `db:migrate:remote`, no `--remote`, no push to `main` or `live`.
- Never write a secret, or the name, address or file of a real person, in the
  code, a test or a commit. This repository is public.
- Never add a dependency, a service or a cost without asking.

## When a check fails

| It says                                  | Do                                          |
| ---------------------------------------- | ------------------------------------------- |
| "not assignable to … `keyof FileRoutesByPath`" | `pnpm -C apps/<app> build`     |
| `ts/consistent-type-assertions`          | read it with a Schema, not `as`             |
| "Put visible words in src/i18n"          | add a key in three languages, use `t("…")`  |
| `files/name`                             | rename the file as the message says         |
| `max-lines`, `max-lines-per-function`, `complexity` | split it, and name the parts     |
| `failures/named-failure`                 | the skill `handle-errors`                   |
| `choices/hidden-choice`, `settings/direct-setting` | the skill `add-setting`           |
| `order/…`                                | `pnpm -C <folder> lint:fix`                 |
| a property failed after some tests       | the counterexample is a real bug: repair it |
| `test` or Playwright finds no browser    | `pnpm -C <app> exec playwright install chromium` |
| a package is not found                   | `pnpm install`                              |
