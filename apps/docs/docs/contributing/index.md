---
position: 1
label: Make a change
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
6. Merge once the [checks](./ci.md) are green, and it's approved where the
   repository [asks for it](./lifecycle.md#merge).
7. See that it works where it runs. A merge is the
   [deployment](../infrastructure/delivery.md), and a green check doesn't prove
   it.

## Tell people what changed

Every app that people sign in to has a page **News**: what changed, with
pictures, a short roadmap of what comes next, and the link to our server on
Discord. It comes with the app, so it
only tells of what the version in front of them has. A change that people notice
adds its note in the same pull request.

How to write one, take its picture and keep the roadmap true is a skill, for
people and agents alike:
[`.agents/skills/whats-new`](https://github.com/shikanime-studio/websites/blob/main/.agents/skills/whats-new/SKILL.md).
In short:

```ts
// src/i18n/whats-new.ts of the app, the newest first
export const changes: readonly Change[] = [
  {
    doneOn: "2026-12-28",
    words: {
      en: { title: "A place on a map", text: "Tap the place on a map." },
      fr: { title: "…", text: "…" },
      ja: { title: "…", text: "…" },
    },
    picture: { src: map, alt: { en: "…", fr: "…", ja: "…" } },
  },
  // …
];
```

- Say what someone can do now, in the words of who uses the app.
- Leave out what nobody notices, and what is still switched off.
- What changed in every app goes in
  `packages/foundation/src/whats-new/everywhere.ts`, once.
- What is coming is in `src/i18n/roadmap.ts` of the app, without a day. It holds
  only work that was agreed to, and what is out leaves it.

A test refuses a day that doesn't exist, and words that a language misses.

## Propose a large change

A new project, or a change that touches several repositories, starts with a
Shikanime Enhancement Proposal: a short design in
[`enhancements`](https://github.com/shikanime-labs/enhancements). Open an issue
there first. Its number becomes the number of the proposal.

## What's next

- [Development lifecycle](./lifecycle.md): what happens at each step, and why
- [Contribution rules](./rules.md): commits, tests and code
- [Write documentation](./documentation.md)
