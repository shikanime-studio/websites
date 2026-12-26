---
sidebar_position: 18
sidebar_label: Docs
---

# Docs

Docs is this site, at [docs.shikanime.studio](https://docs.shikanime.studio).

| Section      | What it covers                               |
| ------------ | -------------------------------------------- |
| Platform     | who and what the studio is, where to start   |
| Architecture | machines, Kubernetes, how data flows         |
| Networking   | the private network, DNS, certificates       |
| Services     | what runs on the cluster                     |
| Automation   | agents, CI, how changes are made             |
| Products     | the apps, with three pages each              |

## The three pages of an app

| Page         | For                         | Answers                                |
| ------------ | --------------------------- | -------------------------------------- |
| first page   | who uses the app            | what can I do, and what are the limits |
| Technical    | who changes the app         | how do I run it, and where is what     |
| Architecture | who wants to understand it  | what are the parts, and why            |

A change to an app should change its pages in the same pull request.

## Change a page

Each page is a Markdown file in `apps/docs/docs`. **Edit this page** at the
bottom leads to it on GitHub.

Next: [how it is built](./architecture) and [how to work on it](./technical).
