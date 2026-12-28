---
sidebar_position: 7
sidebar_label: Agent skills
---

# Agent skills

A skill is a folder with instructions that an agent reads when a task calls for
it: how to open an issue, review a change or find the cause of a failure. The
studio's are in [`skills`](https://github.com/shikanime-labs/skills), and their
names begin with `sks-`.

They describe the same way of working as [Make a change](./index.md), in the
detail that an agent needs. They work with Hermes, Claude Code, Codex and
others.

## Some of them

| For                    | Skills                                                      |
| ---------------------- | ----------------------------------------------------------- |
| finding out            | `sks-investigate`, `sks-hypothesis`                         |
| planning               | `sks-discussion`, `sks-issue`, `sks-plan`                   |
| doing                  | `sks-dev`, `sks-delegate`, `sks-commit`, `sks-design`       |
| reviewing and merging  | `sks-pr`, `sks-review`, `sks-converge`, `sks-land`          |
| looking after things   | `sks-triage`, `sks-maintenance`, `sks-watch`, `sks-gc`      |
| improving the skills   | `sks-learn`, `sks-curate`, `sks-evolve`                     |

The [README](https://github.com/shikanime-labs/skills#readme) lists all of them.
The repository also has profiles, which give an agent a role: coder, designer or
reviewer.

## Install

```sh
npx skills add shikanime-labs/skills --list            # what there is
npx skills add shikanime-labs/skills --skill sks-dev   # one of them
```

With Hermes: `hermes skills tap add shikanime-labs/skills`. The studio's own
agents install and update them by themselves.

## Write one

An agent always sees the name and the description, and reads the rest only when
the description fits its task. So:

- **The description says when to use it**, not what it contains.
- **The text is short.** What is rarely needed goes in `references/`, with a
  line that says when to read it.
- **What a program can do** goes in `scripts/`.
- **What is true of one organization** goes in `references/`, so that the skill
  works anywhere.
