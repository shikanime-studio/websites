---
position: 3
---

# Contribution rules

These rules hold in every repository. The `AGENTS.md` of a repository can add
its own.

## Commits and branches

- **Commits** have a plain title with a capital letter, without a prefix such as
  `feat:`. The text says why, with the labels `Design:`, `Related:` and `Closes
  #`.
- **`main`** takes only signed commits, in a line, through a pull request. Some
  repositories ask for an [approval](./lifecycle.md#merge), and in some, commits
  need a `Signed-off-by` line.

## Code

- **What comes in** is checked with Effect Schema before it's used: what a
  network, a store, a file, a worker or an address holds, also from another app
  of the studio. It's checked once, where it comes in, and gets a type that says
  what was found, so nothing checks it again
  ([Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/)).
  The linter refuses type casts (`as`) outside of tests.
- **What someone looks at** is in the address of the page: what is open over it,
  a tab, a filter or a search. A refresh, the back button and a sent link then
  show the same. Names of people and files, email addresses and messages never
  are. The skill
  [add-page](https://github.com/shikanime-studio/websites/blob/main/.agents/skills/add-page/SKILL.md)
  has the details.
- **States** that something goes through, such as sending a file, are a tagged
  enum of Effect, with a function that says where each event leads, and an atom
  that holds them. The skill
  [add-state](https://github.com/shikanime-studio/websites/blob/main/.agents/skills/add-state/SKILL.md)
  has the details.
- **Packages** of `websites` feel native where they are used. What our own code
  uses looks like [Effect](https://effect.website): one module for each concept,
  used as `OpenList.make`, with typed errors and no promises. What another tool
  uses looks like that tool's own: a Vite plugin in `./vite`, a component for a
  page. The skill
  [write-package](https://github.com/shikanime-studio/websites/blob/main/.agents/skills/write-package/SKILL.md)
  has the details.
- **Secrets** are never written in clear. See
  [Identity and secrets](../infrastructure/identity-secrets.md#secrets).

## Tests

These are the rules of `websites`:

- **Unit tests** are next to the file they test, as `<module>.spec.ts`. They
  state what always holds, and check it over generated values, with fast-check.
  What has few enough states is checked in all of them.
- **Tests of components** are unit tests too, named `<module>.spec.tsx`. They
  run in Chromium, with `render` of `vitest-browser-react`, so that focus,
  layout and clicks are real. All others run in Node. One that needs a page all
  the same, such as for `localStorage`, is listed under `pages` in
  `vitest.config.ts`.
- **User stories**, what a person does in an app, are tested in a browser, with
  Playwright. Names, files and dates are drawn anew in each run, with
  `generated` of `packages/config`, and are shown when a test fails.

While you work, run them with pnpm. To run them as GitHub does, with the same
tools and browsers and without a network, build them with Nix. With pnpm, get
the browsers once with `pnpm exec playwright install`, in the folder of an app:

```sh
pnpm test                       # in the folder of an app or a package
pnpm test:e2e                   # in the folder of an app
nix build -L .#checks.x86_64-linux.unit-tests             # all unit tests
nix build -L .#checks.x86_64-linux.browser-tests-sorties  # those of an app
```

They are checks of the flake, so `nix flake check` runs them all, which takes
long. They are in `pkgs/tests`. The browser tests use `testers.runNixOSTest`: each
app runs in a small NixOS, with the browsers in it, so there is nothing to
install. The dependencies come from `pnpm-lock.yaml`, and a new one needs no
change in Nix. Tests that passed aren't run again until something that they use
changes.

That NixOS is a container. It needs no virtualization, but a Nix with these lines
in `/etc/nix/nix.conf`, and Linux. On a Mac, `nix flake check` runs only the unit
tests.

```ini
auto-allocate-uids = true
extra-experimental-features = auto-allocate-uids cgroups
extra-system-features = uid-range
```

A test must not need the internet, as there is none in Nix.

## Documentation

- **Docs** change in the same pull request as what they describe. See
  [Write documentation](./documentation.md).
- **Markdown** lines have at most 80 characters. `nix fmt` checks it.
