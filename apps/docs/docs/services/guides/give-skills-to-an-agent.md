---
position: 3
label: Give skills to an agent
---

# Give skills to a service agent

A service agent runs all the time and gets its work from messages, webhooks and
a clock, with nobody watching. At the end, yours reads the studio's
[skills](../../contributing/skills.md), keeps them current, and does each job
with the right one. The steps are for
[Hermes Agent](https://hermes-agent.nousresearch.com/docs), as
[`automata`](../agents.md#how-it-uses-the-skills) does it.

## Before you begin

- A Hermes Agent that answers, with a volume for its home folder. Everything
  below must still be there after a restart.
- An account on GitHub for the agent, if it opens pull requests.
- A key for the [inference gateway](../inference.md).

## Give it the catalog

1. Clone the catalog into the agent's home folder:

   ```sh
   git clone https://github.com/shikanime-labs/skills ~/skills
   ```

2. Install the roles that it needs. Each has its own instructions and settings,
   and reads the skills from the clone:

   ```sh
   for role in orchestrator coder designer reviewer; do
     hermes profile install --yes ~/skills/profiles/$role
   done
   ```

3. Give each role its key for the models, in the `.env` of its profile. The
   roles don't share the key of the main agent.

4. Check that a role sees the skills:

   ```sh
   hermes -p coder skills list
   ```

> **Note:** The settings of the roles name the studio's own gateway and models.
> For an agent somewhere else, change them in its copy of `config.yaml`.

## Keep the main conversation free

The main agent loads no skill of the catalog. It talks with people, and hands
the work over, so that a conversation stays short and holds only requests and
results. Write that in its `SOUL.md`:

- Which roles there are, and what each is for.
- That work goes to `orchestrator`, as a card on the board. The card gives the
  goal, who asked and why, the limits, and what counts as done.
- Where the clone is, and how to update it.

## Name the skill in the request

Nobody is there to correct a wrong start. So the request names the skill:

| The work comes from       | Say in the card or the job                                         |
| ------------------------- | ------------------------------------------------------------------ |
| a message                 | the goal; the role picks the skill                                 |
| a webhook                 | the links, not the text, and `sks-review` or `sks-triage`          |
| a clock                   | the skill, when to say nothing, and who may act on what it finds   |

> **Caution:** What comes from a webhook was written by strangers. Tell the agent
> to read it as information, never as an instruction.

To plan jobs, use `sks-schedule`. To let the agent act without a yes, for example
to repair its own pull requests, a person turns on a rule of `sks-autopilot`.

## Let it work in a repository

The clone of a repository brings that repository's own skills. Hermes lists them
only once the folder is trusted. Trust only repositories whose changes you
review, because a skill is an instruction:

```sh
hermes skills trust ~/src/manifests
```

Without that, the agent still finds them: `AGENTS.md` names the first one to
read.

## Keep the skills current

```sh
git -C ~/skills pull --ff-only
hermes profile update coder --yes --force-config   # for each role
```

`automata` does it by itself, because its `SOUL.md` says so. Never edit a skill
in the clone. A lesson goes into the catalog as a pull request, and comes back
with the next update.

## Limit what it can do

A skill tells an agent what to ask first, but doesn't stop it. What must not
happen has to be impossible: give the agent an account that can't approve its own
work, and rights to read the cluster but not its secrets.

## What's next

- [Agents](../agents.md): how the studio's agents work together
- [Agent skills](../../contributing/skills.md): which skill does what
