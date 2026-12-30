---
sidebar_position: 2
sidebar_label: API
---

# Accounts API

Another app of the studio reads and makes projects, and finds people, with these
requests, in the name of someone who allowed it. It reads handles in its own
name. Each request takes an access token of Accounts, meant for Accounts itself.

## Projects

The contract is `@shikanime-studio/app/access/projects`. The scope
`accounts.projects.read` sees projects, and `accounts.projects.make` also makes
and changes them.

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

## People

The contract is `@shikanime-studio/app/access/people`, and the scope is
`accounts.people.find`.

The calls are Effect RPC at `/rpc/people`:

| Call     | What it does                                                   |
| -------- | -------------------------------------------------------------- |
| `find`   | takes a `name`, finds up to 8 people: their id, name and picture |
| `invite` | takes a `person`, gives the name and email address of one      |

Only people who agreed in their profile are in an answer. A banned person, or
one whose address isn't verified, never is. Anyone else is answered like someone
who doesn't exist. Accents count: "lea" doesn't find "Léa".

## Handles

A handle is the one name that someone chose for their addresses in every app.
The contract is `@shikanime-studio/app/access/handles`, and the scope is
`accounts.handles.read`. An app asks in its own name, with a token that
`@shikanime-studio/app/access/own-token` gets and keeps.

The calls are Effect RPC at `/rpc/handles`:

| Call       | What it does                                              |
| ---------- | --------------------------------------------------------- |
| `holderOf` | takes a `handle`, gives the id of the person, or `null`   |
| `handleOf` | takes the id of a `person`, gives their handle, or `null` |

A banned person is answered like someone who doesn't exist. What a handle may
look like, and which ones nobody can take, is in
`@shikanime-studio/app/access/handle`.

## Permissions

To see how a permission works, read
[Using another app for someone](./architecture.md#using-another-app-for-someone).
To give one to an app, [register the app](./guides/register-an-app.md).
