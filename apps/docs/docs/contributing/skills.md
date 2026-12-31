---
position: 9
label: Agent skills
---

# Agent skills

A skill is a folder with instructions that an agent reads when a task calls for
it. The studio writes down how it works as skills, so that any agent, even one
with a small model, can take on a job and do it the same way as the last one.
People can read them too: they're plain Markdown.

## Two places

| Skills about                                       | Are in                                                          | Names                    |
| -------------------------------------------------- | --------------------------------------------------------------- | ------------------------ |
| how to work, the same in every repository          | [`skills`](https://github.com/shikanime-labs/skills), the catalog | `sks-dev`, `sks-review` |
| one repository: its files, its checks, its dangers | `.agents/skills/` of that repository                            | `manifests-change`       |

An agent needs both. The catalog says how to get a change reviewed and merged.
The repository says which file to edit, how to check it, and what to ask before
touching anything.

## From a request to the end

`sks-dev` takes a change from start to finish. It loads the skill of each step
by itself, so you don't have to name them.

```mermaid
flowchart TB
  T[Request] --> P[Plan: sks-issue]
  P --> R[Read the repository's skill]
  R --> C[Change: sks-dev, sks-edit]
  C --> D[Record: sks-doc]
  D --> V[Review: sks-review]
  V --> PR[Pull request: sks-pr]
  PR --> M[Merge: sks-land]
  M --> L[Check where it runs]
  L --> S[Record again: better skills]
```

| Step                | What happens                                                                       |
| ------------------- | ---------------------------------------------------------------------------------- |
| plan                | when the direction is open, an issue says what's wrong and how one knows it's solved |
| read the repository | its `AGENTS.md` names the first skill to read, and that one leads to the others    |
| change              | in a branch and folder of its own, with the checks that the skill gives            |
| record              | the docs that the change made wrong are corrected, in the same pull request        |
| review              | nothing that blocks may be left before the pull request opens                      |
| merge               | only with a person's yes, or under a rule that a person set                        |
| check               | the running service or machine shows the change; "merged" isn't the end             |
| record again        | what cost time becomes a line in the skill that would have warned about it         |

The last step is why the skills get better. Each piece of work ends with a line
such as `Recorded: storage-authoring`, or `Recorded: nothing, because it was
routine`.

## Start with the right one

Say what you want in plain words: the agent picks the skill from its
description. To choose yourself, start here:

| You want to                                | Start with                      |
| ------------------------------------------ | ------------------------------- |
| change code or a configuration             | `sks-dev`                       |
| find out why something fails               | `sks-investigate`               |
| open an issue, or settle a direction       | `sks-issue`, `sks-plan`         |
| review a change                            | `sks-review`                    |
| get a pull request ready, then merge it    | `sks-pr`, `sks-land`            |
| work through a board of tasks              | `sks-iterate`                   |
| lead several goals from one conversation   | `sks-coordinate`                |
| do the same thing in many places           | `sks-bulk`                      |
| update dependencies, look after the repositories | `sks-maintenance`, `sks-triage` |
| look for problems                          | `sks-audit`                     |
| let work run without anyone asking         | `sks-schedule`, `sks-autopilot` |
| plan for an outage, or test a recovery     | `sks-continuity`                |
| improve a skill, or make one from a source | `sks-curate`                    |

Two more are always there: `sks-harness` knows the agent's program and the
organization, and `sks-task` keeps track of the steps. How they all depend on
each other is in
[agent-workflow.md](https://github.com/shikanime-labs/skills/blob/main/docs/agent-workflow.md).

## The skills of a repository

Each repository of `shikanime-labs` that people and agents often change has the
same layout:

```text
AGENTS.md                              names the first skill to read
.agents/skills/<repository>-change/    where every change starts
.agents/skills/<subject>-authoring/    writes or edits one kind of thing
.agents/skills/<subject>-recovery/     repairs it
```

Names can also end in `migration`, which moves something, and `rollout`, which
delivers it. The first skill always has the same parts, in the same order: find
the skill or the file, look before editing, edit, check, say what it affects, ask
first, finish, pitfalls, verification.

**Ask first** lists what an agent never does without a yes, such as deleting a
volume or restarting a database.

## The instructions of `websites`

They're written so that a small model can work with them alone, and each part is
read only when it's needed:

| File                              | Says                                             |
| --------------------------------- | ------------------------------------------------ |
| `AGENTS.md`                       | the steps, the commands, and what never to do    |
| `apps/AGENTS.md`, `packages/AGENTS.md` | what holds for all apps, or all packages    |
| `AGENTS.md` of an app or a package | what to copy from, where things are, what to watch out for |
| `.agents/skills/<task>/SKILL.md`  | one kind of change, step by step, with the rules |

A test of `packages/config` refuses one with more than 160 lines, one that names
a file or a script that isn't there, and an app without its own. When you move a
file, that test says what to correct. What a linter or a test can check goes
there, and not in these files.

## Install the catalog

```sh
npx skills add shikanime-labs/skills --list      # what there is
npx skills add shikanime-labs/skills -g          # all of them
```

The skills load each other, so install all of them. With Hermes, use
`hermes skills tap add shikanime-labs/skills`. For others, see the
[README](https://github.com/shikanime-labs/skills#readme).

The skills of a repository come with its clone:

| Agent        | How it finds them                                             |
| ------------ | ------------------------------------------------------------- |
| Claude Code  | reads `AGENTS.md`, which names the first one                  |
| Hermes Agent | lists them after `hermes skills trust`, once in each clone    |
| Mistral Vibe | lists them once you trust the folder                          |

Agents that run all the time are set up another way:
[Give skills to a service agent](../services/guides/give-skills-to-an-agent.md).

## Improve or add one

An agent always sees the name and the description, and reads the rest only when
the description fits its task. So:

- **The description says when to use it**, not what it contains.
- **The text is short and exact**: commands that can be copied, when to stop, and
  what to ask first. Write it for the smallest model that will use it.
- **What is rarely needed** goes in `references/`, with a line that says when to
  read it. **What a program can do** goes in `scripts/`.
- **A new skill comes last.** First look for one that already owns the job, and
  correct it.
- **The repositories are public.** Leave out secrets, private names and what went
  wrong on a certain day.

A lesson about one repository goes in the same pull request as the change that
taught it. One about the way of working is a small pull request of its own in
`skills`, with `sks-curate`.

## What's next

- [Make a change](./index.md): the same steps, for people
- [Agents](../services/agents.md): the ones that use these skills every day
