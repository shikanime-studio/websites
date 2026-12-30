---
sidebar_position: 3
---

# Contribution rules

These rules hold in every repository. The `AGENTS.md` of a repository can add
its own.

## Commits and branches

- **Commits** have a plain title with a capital letter, without a prefix such as
  `feat:`. The text says why, with the labels `Design:`, `Related:` and `Closes
  #`.
- **`main`** takes only signed commits, in a line, through a pull request with
  an approval. In some repositories, commits need a `Signed-off-by` line.

## Code

- **What comes in** is checked with Effect Schema before it's used: what a
  network, a store, a file, a worker or an address holds, also from another app
  of the studio. It's checked once, where it comes in, and gets a type that says
  what was found, so nothing checks it again
  ([Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/)).
  The linter refuses type casts (`as`) outside of tests.
- **Packages** of `websites` feel native where they are used. What our own code
  uses looks like [Effect](https://effect.website): one module for each concept,
  used as `OpenList.make`, with typed errors and no promises. What another tool
  uses looks like that tool's own: a Vite plugin in `./vite`, an Astro
  integration in `./astro`, a component for a page. "Packages" in its
  `AGENTS.md` has the details.
- **Secrets** are never written in clear. See
  [Identity and secrets](../infrastructure/identity-secrets.md#secrets).

## Tests

These are the rules of `websites`:

- **Unit tests** are next to the file they test, as `<module>.spec.ts`. They
  state what always holds, and check it over generated values, with fast-check.
  What has few enough states is checked in all of them.
- **User stories**, what a person does in an app, are tested in a browser, with
  Playwright. Names, files and dates are drawn anew in each run, with
  `generated` of `packages/config`, and are shown when a test fails.

## Documentation

- **Docs** change in the same pull request as what they describe. See
  [Write documentation](./documentation.md).
- **Markdown** lines have at most 80 characters. `nix fmt` checks it.
