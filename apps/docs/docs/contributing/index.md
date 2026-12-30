---
sidebar_position: 1
sidebar_label: Make a change
---

# Make a change

The steps are the same in every repository, for people and for agents.

```mermaid
flowchart LR
  I[Issue: what is wrong] --> B[Branch] --> C[Change and check]
  C --> PR[Pull request] --> R[Checks and review]
  R -->|squash| M[main] --> D[Deployed]
```

## Before you begin

- [Set up your computer](./get-started.md).
- Read the `AGENTS.md` of the repository. It has the rules that these pages
  leave out.

## Find what to edit

| To change                          | Edit                                          |
| ---------------------------------- | --------------------------------------------- |
| a web app, its look, these docs    | `websites`                                    |
| the game                           | `hakurei`                                     |
| a service, an alert, a model       | `manifests`                                   |
| a machine, or the agent on it      | `machines`                                    |
| who may reach what                 | `tailnet`                                     |
| a dashboard                        | `dashboards`, then its version in `manifests` |
| how agents work                    | `skills`                                      |
| a check that all repositories use  | `actions`                                     |

[Repositories](../platform/repositories.md) lists them all.

## Make the change

1. Say what's wrong in an issue, and how one will know that it's solved. A small
   fix can go straight to a pull request.
2. Create a branch. If several things are in progress, give each its own folder
   with `git worktree add`.
3. Change the code, and the docs that describe it. When people will notice it in
   an app, [tell them](#tell-people-what-changed).
4. Run `nix fmt`, then the tests of the repository.
5. Open a pull request. Say why, what changes, and how you checked it.
6. Merge once the [checks](./ci.md) are green and it's approved.
7. See that it works where it runs. A merge is the
   [deployment](../infrastructure/delivery.md), and a green check doesn't prove
   it.

## Tell people what changed

Every app that people sign in to has a page **What's new**, the last one of its
**Guide**. It comes with the app, so it only tells of what the version in front
of them has.

Add an entry at the top of `src/i18n/whats-new.ts` of the app:

```ts
export const changes: readonly Change[] = [
  {
    doneOn: "2026-12-28",
    words: {
      en: { title: "A place on a map", text: "Tap the place on a map." },
      fr: { title: "…", text: "…" },
      ja: { title: "…", text: "…" },
    },
  },
  // …
];
```

- Say what someone can do now, in a title and one or two sentences. Leave out
  how it's built, and numbers of pull requests.
- Leave out what nobody notices, and what is still switched off.
- What changed in every app goes in
  `packages/foundation/src/whats-new/everywhere.ts`, once.

A test refuses a day that doesn't exist, and words that a language misses.

## Propose a large change

A new project, or a change that touches several repositories, starts with a
Shikanime Enhancement Proposal: a short design in
[`enhancements`](https://github.com/shikanime-labs/enhancements). Open an issue
there first. Its number becomes the number of the proposal.

## What's next

- [Contribution rules](./rules.md): commits, tests and code
- [Write documentation](./documentation.md)
- [Deploy a web app](./deploy-a-web-app.md)
