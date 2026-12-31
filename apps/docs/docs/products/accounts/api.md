---
position: 2
label: API
---

# Accounts API

Another app of the studio finds people with these requests, in the name of
someone who allowed it. It reads handles and roles in its own name. Each request
takes an access token of Accounts, meant for Accounts itself.

## People

The contract is `@shikanime-studio/accounts-sdk/people`, whose service
`People` makes the calls, and the scope is
`accounts.people.find`.

The calls are Effect RPC at `/rpc/people`:

| Call     | What it does                                                     |
| -------- | ---------------------------------------------------------------- |
| `find`   | takes a `name`, finds up to 8 people: their id, name and picture |
| `invite` | takes a `person`, gives the name and email address of one        |

Only people who agreed in their profile are in an answer. A banned person, or
one whose address isn't verified, never is. Anyone else is answered like someone
who doesn't exist. Accents count: "lea" doesn't find "Léa".

## Handles

A handle is the one name that someone chose for their addresses in every app.
The contract is `@shikanime-studio/accounts-sdk/handles`, and the scope is
`accounts.handles.read`. An app asks in its own name, with a token that the
service `Handles` gets and keeps.

The calls are Effect RPC at `/rpc/handles`:

| Call       | What it does                                              |
| ---------- | --------------------------------------------------------- |
| `holderOf` | takes a `handle`, gives the id of the person, or `null`   |
| `handleOf` | takes the id of a `person`, gives their handle, or `null` |

A banned person is answered like someone who doesn't exist. What a handle may
look like, and which ones nobody can take, is in
`@shikanime-studio/accounts-sdk/handle`.

## Roles

What someone is in the studio: `user`, `support`, `developer` or `admin`. An app
asks before it opens a page that only some may see. It better asks for a right,
such as `ticket:treat`, than for a role: which roles have it is for Accounts to
say, in `src/lib/roles.ts`. The contract is
`@shikanime-studio/accounts-sdk/roles`, and the scope is `accounts.roles.read`.
An app asks in its own name, and only one that was registered with `--own roles`
may.

The calls are Effect RPC at `/rpc/roles`:

| Call     | What it does                                                        |
| -------- | ------------------------------------------------------------------- |
| `roleOf` | takes the id of a `person`, gives their role                        |
| `may`    | takes a `person` and a `right`, says whether their role allows it   |
| `whoMay` | takes a `right`, gives the ids and names of all whose role allows it |

A banned person, or one who doesn't exist, is a `user`, and in no list.

## Credit

What someone paid ahead, which an app takes from for what isn't free. See [how it
works](./architecture.md#credit). The contract is
`@shikanime-studio/accounts-sdk/credit`, whose service `Credit` makes the calls,
and the scope is `accounts.credit.take`. An app asks in its own name, and only
one that was registered with `--own credit` may.

The calls are Effect RPC at `/rpc/credit`:

| Call           | What it does                                                    |
| -------------- | --------------------------------------------------------------- |
| `creditOf`     | takes the id of a `person`, gives what they have left           |
| `takeCredit`   | takes a `person`, a `meter`, how many `units` and a `key`, and gives what they have left after it |
| `returnCredit` | takes a `person` and a `key`, and gives back what was taken under it |

Amounts are in millionths of a euro. The meters are `compute`, in neurons of
Cloudflare, and `storage`, in bytes kept for a day.

| Error             | When                                                          |
| ----------------- | ------------------------------------------------------------- |
| `CreditClosed`    | the experiment isn't open to them: treat them as without credit |
| `NotEnoughCredit` | it costs more than they have. Nothing was taken               |
| `CreditReturned`  | the key was given back before. Take a new one to try again    |

## Permissions

To see how a permission works, read
[Using another app for someone](./architecture.md#using-another-app-for-someone).
To give one to an app, [register the app](./guides/register-an-app.md).

Projects are not here: [Fade](../fade/architecture.md) has them, and answers for
them.
