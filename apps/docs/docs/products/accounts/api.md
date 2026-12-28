---
sidebar_position: 2
sidebar_label: API
---

# Accounts API

Another app of the studio reads and makes projects with these requests, in the
name of someone who allowed it. The contract is
`@shikanime-studio/app/access/projects`.

Each request takes an access token of Accounts, meant for Accounts itself. The
scope `accounts.projects.read` sees projects, and `accounts.projects.make` also
makes and changes them.

| Request under `/api/projects`     | Scope | What it does                           |
| --------------------------------- | ----- | -------------------------------------- |
| `GET /`                           | any   | the projects of the person             |
| `GET /:project`                   | any   | one, with its people                   |
| `POST /`                          | make  | makes one, with an `id` of its choice  |
| `PATCH /:project`                 | make  | gives it another name                  |
| `DELETE /:project`                | make  | deletes it, for everyone               |
| `PUT /:project/people/:person`    | make  | puts someone in, or gives another role |
| `DELETE /:project/people/:person` | make  | takes someone out                      |

A person is known by their id at Accounts. A project that the person isn't in,
or that another app made, is answered like one that doesn't exist.

To see how the permission works, read
[Using another app for someone](./architecture.md#using-another-app-for-someone).
To give it to an app, [register the app](./guides/register-an-app.md).
