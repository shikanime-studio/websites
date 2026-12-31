---
position: 6
---

# Development lifecycle

How a change goes from an idea to something that runs, and what holds it back
when it's wrong. It's the same path for people and for agents. To take it
yourself, follow [Make a change](./index.md).

```mermaid
flowchart TB
  I[Idea: issue or proposal] --> B[Branch: change, format, test]
  B --> PR[Pull request: checks and review]
  PR --> Q[Merge queue: build everything]
  Q --> M[main]
  M --> D[Deployed: each place pulls it]
  D --> W[Watched: alerts and dashboards]
```

| Stage        | What happens                                        | What must be true to go on                  |
| ------------ | --------------------------------------------------- | ------------------------------------------- |
| Idea         | an issue says what's wrong, a proposal how to do it | one knows how to tell that it's solved      |
| Branch       | the change, its docs and its tests                  | the format and the tests pass locally       |
| Pull request | GitHub Actions checks it, and it's reviewed         | the required checks are green               |
| Merge queue  | everything is built on top of the newest `main`     | all of it builds                            |
| Deployment   | clusters, machines and web apps take the new `main` | what runs is healthy                        |
| Operation    | alerts, dashboards, updates, recovery tests         | nothing: what is found starts a new change |

## Idea

A small fix needs no issue. Anything that others should agree to first gets one,
and a change that touches several repositories gets a
[proposal](./index.md#propose-a-large-change).

## Branch

Every repository brings its own tools with Nix, so a computer, an agent and
GitHub use the same versions. The shells, formatters and Git hooks are shared:
they come from [`devlib`](https://github.com/shikanime-labs/devlib).

| Before     | What looks at the change                                             |
| ---------- | -------------------------------------------------------------------- |
| a commit   | the hooks: forgotten secrets, stray spaces, the title of the commit  |
| a push     | you: `nix fmt`, then the tests of the repository                     |

Branches are named after what they are, such as `fix/<name>` or `docs/<name>`.
Many repositories refuse other names.

## Pull request

A pull request has one subject. It says why, what changes, what restarts or
moves when it's merged, and how it was checked.

Opening it starts the [checks](./ci.md). A draft skips nearly all of them, so
mark it as ready before you rely on a green result. Large work is split into a
stack, where each pull request builds on the one before. The checks run on each
of them.

## Merge

`main` takes only signed commits, in one line, and each pull request becomes one
commit. The rest depends on the repository:

| Repositories                                              | To merge                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `machines`, `manifests`, `skills`, `devlib`, `dotfiles`   | green checks, then the merge queue. No approval is needed                       |
| `websites`                                                | green checks, an approval, no open conversation, and a branch level with `main` |

The merge queue puts the pull request on top of the newest `main`, together with
those that wait before it, and checks the result. So two changes that are each
fine alone, but not together, don't reach `main`. What was tested is the commit
that lands.

A person decides on the merge. An agent merges only with a person's yes, or
under a rule that a person set.

These rules are code too, in the `alchemy.run.ts` of
[`machines`](https://github.com/shikanime-labs/machines/blob/main/alchemy.run.ts)
for the first row, and are
[applied by hand](../infrastructure/guides/change-cloud-resources.md).

## Deployment

A merge is the deployment. Nothing outside pushes to a cluster or a machine:
each looks at Git and changes itself. Web apps follow `main` in rounds, every
two hours. How often each looks, and what to do when a change doesn't arrive, is
in [Delivery](../infrastructure/delivery.md).

There is no staging copy of everything. What takes its place:

- **Checks that come close to the real thing:** clusters are put together
  completely, machines are built, and some start as virtual machines
- **One machine at a time**, for what can cut a machine off, such as its kernel
  or its network
- **The last good version stays** when a machine doesn't build, or when a web
  app fails its build
- **A look at what runs**, after each merge. "Merged" isn't the end

## Versions

Most repositories have no versions: `main` is what runs. Those that others
depend on have some:

| What               | Its version                                                 | Who takes it                                                 |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------ |
| `actions`          | a tag, such as `v10.1.0`                                    | the workflows of every repository                            |
| `dashboards`       | a tag                                                       | `manifests`, which names it                                  |
| images of `machines` | the last tag, the commits since, and the commit: `v1.0.4-331-gf0e657a9` | `manifests`, which pins it with its digest    |
| `devlib`, `skills` | a commit                                                    | the `flake.lock` of who uses them                            |

So a change in one of these reaches nobody until a second pull request raises
the version where it's used. How a tag becomes a release is in
[Checks](./ci.md#from-a-tag-to-a-release).

## Operation

- **Alerts and dashboards** say when something breaks:
  [Observability](../infrastructure/observability.md).
- **Going back** is a revert, which takes the same path:
  [Roll back a change](../infrastructure/guides/roll-back.md).
- **Updates** come from Renovate, as pull requests. They pass the same checks,
  and someone reads what changed before the merge.
- **Disasters** are planned for, and the plan is tested:
  [Continuity](../infrastructure/continuity.md).
- **What was learned** is written where the next one will see it: these docs, or
  the [skill](./skills.md) that would have warned about it.

## Learn more

- [Checks](./ci.md): what GitHub Actions runs, and when
- [Fix a failed check](./fix-a-failed-check.md)
- [Contribution rules](./rules.md)
