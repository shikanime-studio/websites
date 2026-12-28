---
sidebar_position: 1
sidebar_label: Making a change
---

# Making a change

The steps are the same in every repository, for people and for agents.

```mermaid
flowchart LR
  I[Issue: what is wrong] --> B[Branch] --> C[Change and check]
  C --> PR[Pull request] --> R[Checks and review]
  R -->|squash| M[main] --> D[Deployed]
```

1. **Say what is wrong** in an issue, and how one will know that it is solved. A
   small fix can go straight to a pull request.
2. **Work on a branch**, in a folder of its own if several things are in
   progress: `git worktree add`.
3. **Check it**: `nix fmt`, then the tests of the repository.
4. **Open a pull request.** Say why, what changes, and how you checked it.
5. **Merge** once the checks are green and it is approved.
6. **See that it works** where it runs. A merge is the
   [deployment](../infrastructure/delivery), and a green check does not prove
   it.

## Set up

You need [Nix](https://nixos.org) with flakes, and preferably direnv.

```sh
git clone https://github.com/shikanime-studio/websites
cd websites
direnv allow        # or: nix develop --no-pure-eval
```

That gives you the tools of that repository, in the right versions. How to run
one app is on its Technical page, such as [Fade's](../products/fade/technical).

## Where do I change it?

| To change                                 | Edit                                                       |
| ----------------------------------------- | ---------------------------------------------------------- |
| a web app, its look, these docs           | `websites`                                                 |
| the game                                  | `hakurei`                                                  |
| a service, an alert, a model              | `manifests`                                                |
| a machine, or the agent on it             | `machines`                                                 |
| who may reach what                        | `tailnet`                                                  |
| a dashboard                               | `dashboards`, then its version in `manifests`              |
| how agents work                           | `skills`                                                   |
| a check that all repositories use         | `actions`                                                  |

Read the repository's `AGENTS.md` first. It has the rules that these pages leave
out.

## Rules

- **Commits**: a plain title with a capital letter, without a prefix such as
  `feat:`. The text says why, with the labels `Design:`, `Related:` and
  `Closes #`.
- **`main`** takes only signed commits, in a line, through a pull request with
  an approval. In some repositories, commits need a `Signed-off-by` line.
- **Markdown** lines have at most 80 characters. `nix fmt` checks it.
- **Tests** in `websites` are next to the file they test, as `<module>.spec.ts`.
  They state what always holds, and check it over generated values, with
  fast-check. What has few enough states is checked in all of them.
- **User stories**, what a person does in an app, are tested in a browser, with
  Playwright. Names, files and dates are drawn anew in each run, with
  `generated` of `packages/config`, and are shown when a test fails.
- **What comes in** is checked with Effect Schema before it is used: what a
  network, a store, a file, a worker or an address holds, also from another app
  of the studio. The linter refuses type casts (`as`) outside of tests.
- **Docs** change in the same pull request as what they describe.
- **Secrets** are never written in clear: see
  [Identity and secrets](../infrastructure/identity-secrets#secrets).

## Large changes

A new project, or a change that touches several repositories, starts with a
Shikanime Enhancement Proposal: a short design in
[`enhancements`](https://github.com/shikanime-labs/enhancements). Open an issue
there first. Its number becomes the number of the proposal.
