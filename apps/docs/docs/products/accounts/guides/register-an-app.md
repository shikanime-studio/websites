---
position: 4
---

# Register an app

An app needs a client in Accounts before it can sign people in. An app can't
register itself: a developer or an admin does it.

## Before you begin

- You need the role of developer or admin. See
  [Manage roles](./manage-roles.md).
- Know every callback address of the app, on your computer and online.

## Register it on the page

1. Open [`/settings/apps`](https://accounts.shikanime.studio/settings/apps).
2. Under **Register an app**, enter its name. People see it when the app asks
   for their account.
3. Under **Addresses to come back to**, enter the callback addresses, one on
   each line, with `https`. Only `localhost` can do without.
4. Press **Register**.
5. Copy the client ID and the secret. The secret is shown only once.
6. Put the secret in the app's `ACCOUNTS_CLIENT_SECRET`. Never commit it.

## Register it with the script

Use the script for a client in your local database, or for an app that
[uses another one](../architecture.md#using-another-app-for-someone).
Run it in `apps/accounts`:

```sh
node scripts/register-client.mjs --id reiya --name Reiya \
  --redirect http://localhost:3103/api/auth/callback/accounts \
  --out /tmp/reiya-client.json --local
```

> **Caution:** Without `--local`, the script changes the live database.

| Option             | What it does                                                         |
| ------------------ | -------------------------------------------------------------------- |
| `--redirect`       | a callback address. Repeat it for each one: it replaces the whole list |
| `--out`            | writes the secret to a file, once. Only its hash is stored. Keep the file out of the repository |
| `--public`         | for a program on someone's computer. See [below](#register-a-program-on-a-computer) |
| `--uses transfert` | lets people allow the app to use Transfert in their name. It needs a second `--redirect`, to `/api/auth/callback/accounts-transfert`. Without it, the permission is taken away |
| `--uses people`    | the same for finding people who agreed to it. Its `--redirect` ends in `accounts-people` |
| `--uses files`     | the same for keeping files in Boites. Its `--redirect` ends in `accounts-files` |
| `--uses sorties` | the same for seeing people's sorties about a thing of the app. Its `--redirect` ends in `accounts-sorties` |
| `--uses sorties-files` | the same for sending files to the people on their sorties. Its `--redirect` ends in `accounts-sorties-files` |
| `--uses sorties-plan` | the same for planning sorties for people. Its `--redirect` ends in `accounts-sorties-plan` |
| `--uses links-sorties` | the same for showing sorties on people's pages of links. Its `--redirect` ends in `accounts-links-sorties` |
| `--own boxes`      | lets the app open the boxes that it made in Boites in its own name, with nobody signed in. No person is asked, so give it only to an app that needs it. Without it, the permission is taken away |
| `--own roles`      | lets the app ask what someone is in the studio, and who the admins are, for pages that only admins see. Fade and Reiya do |
| `--own credit`     | lets the app take from the credit of people for what they use. Only Boites does |
| `--local`          | changes the local database                                           |

Running the script again with `--out` changes the app's secret, and the app
can't sign anyone in until it has the new one. Without `--out`, the app keeps
its secret, and only its addresses and permissions change.

The script also lets the app do two things in its own name: notify people, with
the permission `accounts.notify`, and read [handles](../api.md#handles), with
`accounts.handles.read`. An app that was registered on the page has neither.

It also gives Accounts the address where the app hears that
[a session is over](../architecture.md#signing-out): `/api/auth/session-ended`, at
the site of the first `--redirect`. An app that was registered on the page is not
told, and keeps its own session.

### Register a program on a computer

A game or a tool that people install can't keep a secret: anybody could read it
there. Give it `--public`. It then has no secret, and has to use PKCE.

```sh
node scripts/register-client.mjs --id hakurei --name Hakurei \
  --redirect http://127.0.0.1:48211/callback --public --local
```

Such an app signs people in, and does nothing else: `--out`, `--uses` and
`--own` are refused. It isn't told when a session is over. The page in the
settings can't register one.

## Registered studio apps

| App       | Client      | Callback                      |
| --------- | ----------- | ----------------------------- |
| Boites    | `boites`    | `/api/auth/callback/accounts` |
| Fade      | `fade`      | `/api/auth/callback/accounts` |
| Hakurei   | `hakurei`   | `http://127.0.0.1:48211/callback`, with `--public` |
| Links     | `links`     | `/api/auth/callback/accounts` |
| Reiya     | `reiya`     | `/api/auth/callback/accounts` |
| Sorties   | `sorties`   | `/api/auth/callback/accounts` |
| Transfert | `transfert` | `/api/auth/callback/accounts` |

Sorties also uses Transfert. Fade and Transfert use `files`.

## What's next

- [How sign-in works, step by step](../architecture.md#signing-in-to-an-app)
