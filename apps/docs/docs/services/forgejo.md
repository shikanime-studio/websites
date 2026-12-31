---
position: 7
---

# Forgejo

[Forgejo](https://forgejo.org) is the studio's own code forge. The work happens on
GitHub. The forge is the copy that is left if GitHub isn't there, and machines
can update from it.

```mermaid
flowchart LR
  GH[GitHub] -->|repositories, issues| GM[Gitea Mirror]
  GM --> F[Forgejo]
  P[Person] -->|web, Git| F
  F -->|jobs| R[Forgejo Runner]
  M[Machines] -->|if GitHub is gone| F
```

## At a glance

| About | In short |
| ----------- | -------------------------------------------------------------------------------- |
| Used from   | a browser, or Git over HTTPS and SSH                                             |
| Sign-in     | [Authelia](./foundation.md#sign-in); an SSH key for Git                          |
| Data        | the repositories on a large volume, and a PostgreSQL database                    |
| If it stops | work goes on at GitHub, and the mirror catches up later                          |
| Folders     | `forgejo`, `forgejo-postgres`, `gitea-mirror`, `forgejo-runner`                  |

## The mirror

Gitea Mirror looks for new and changed repositories on GitHub and copies them,
with their issues, labels, milestones, pull requests, releases and wikis. The
copy goes one way: a mirrored repository can only be read on the forge.

## The runner

Forgejo Runner does the jobs that a repository describes, like GitHub Actions
does. Each job runs in containers of its own, away from the machine and from the
other services, and gives way when a machine is busy.
