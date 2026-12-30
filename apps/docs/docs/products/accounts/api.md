---
sidebar_position: 2
sidebar_label: API
---

# Accounts API

Another app of the studio finds people with these requests, in the name of
someone who allowed it. Each request takes an access
token of Accounts, meant for Accounts itself.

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

## Permissions

To see how a permission works, read
[Using another app for someone](./architecture.md#using-another-app-for-someone).
To give one to an app, [register the app](./guides/register-an-app.md).

Projects are not here: [Fade](../fade/architecture.md) has them, and answers for
them.
