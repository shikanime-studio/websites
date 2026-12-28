---
sidebar_position: 3
sidebar_label: Architecture
---

# Accounts architecture

Accounts is an OpenID Connect provider. The other apps are its clients.

```mermaid
flowchart LR
  subgraph apps["Apps"]
    FADE[Fade]
    REIYA[Reiya]
    SORTIES[Sorties]
    TRANSFERT[Transfert]
  end
  apps -->|OpenID Connect| ACC[Worker: accounts]
  ACC -->|OAuth, One Tap| GOOGLE[Google]
  ACC --> D1[(D1: accounts)]
```

## Signing in to an app

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as App
  participant A as Accounts
  B->>R: sign in
  R-->>B: go to Accounts
  B->>A: authorize
  opt not signed in
    A-->>B: /login, with Google
  end
  opt first time
    A-->>B: /consent
  end
  A-->>B: back to the app, with a code
  B->>R: code
  R->>A: code and client secret
  A-->>R: tokens
  R-->>B: the app's own session
```

After that, the app does not ask Accounts again until its own session ends. Each
app has its own cookie, so signing out of one leaves the others.

| What                | Lasts      |
| ------------------- | ---------- |
| Code                | 10 minutes |
| Access token        | 1 hour     |
| Refresh token       | 30 days    |

An app may ask for `openid`, `profile`, `email` and `offline_access`, and for
the permissions below that it was registered with. The
discovery document is at `/api/auth/.well-known/openid-configuration`.

## Using another app for someone

The apps reach each other in the name of a person who allowed it, never on their
own. A permission is named after the app and what it lets others do.

| Permission       | Lets an app                      | Used by |
| ---------------- | -------------------------------- | ------- |
| `transfert.send` | send files, and revoke those     | Sorties |
| `accounts.projects.read` | see the projects of a person, and who is in them | Transfert |
| `accounts.projects.make` | make projects, and see and change those | none yet |

- It is asked apart from signing in, when someone first needs it.
- The token names the one app it is for, and is refused by the others. It lasts
  10 minutes.
- The app that is asked checks the token with the public keys of Accounts, and
  does not ask whether it still stands. So after removing the access under "Apps
  and websites", a token that was given can work for up to 10 minutes.

The names are in `packages/app/src/access/scopes.ts`, with what both sides need.

Accounts itself does ask whether the permission still stands, so with projects
removing the access counts at once.

## Projects

A project is an organization of Better Auth's plugin, with roles of our own in
`packages/app/src/access/project-roles.ts`. Every app checks a role there.

```mermaid
flowchart LR
  PEOPLE[People] -->|make, invite, join| ACC[Accounts: name, people, roles]
  APP[An app that makes projects] -->|accounts.projects.make| ACC
  T[Transfert: a folder for each] -->|accounts.projects.read| ACC
  FADE[Fade] -->|opens the folder| T
```

- The plugin's own addresses are closed. They give away email addresses and take
  roles that a project does not have. The pages and `/api/projects` go through
  `src/lib/projects/projects.ts`, which says in each statement who may do it.
- An invitation is for an address, not a link. It is found only by who signs in
  with that address, once it was checked.
- An app puts in only people who use it already. It sees and changes only
  projects that it made, or all of them if it may only look.
- Who makes a project may choose its id, a UUID. The same request twice then
  makes one project.

## One tap

Who is signed out of an app sees a prompt over its page. It is `/one-tap` of
Accounts, in a frame.

```mermaid
sequenceDiagram
  participant U as Page of the app
  participant P as Prompt of Accounts, in a frame
  participant H as Hidden frame
  U->>P: open, for this app
  alt signed in to Accounts
    P->>P: Continue as ...
  else
    P->>P: Google One Tap
  end
  P->>P: remember that the app is allowed
  P-->>U: someone is in
  U->>H: the sign-in above, out of sight
  H-->>U: the app's own session
```

- The app never learns who is there before the tap.
- The tap counts as the answer to `/consent`. The app is then listed under "Apps
  and websites", where it can be removed.
- Only Accounts asks Google, so Google has to know no other address. This works
  because all apps are under `shikanime.studio`.
- Google is asked only where the browser draws the prompt, as Chrome does.
  In Firefox and Safari, Google would open a window, which can stay blank on a
  phone. Without a session on Accounts, people use the app's button there.
- When the hidden sign-in fails, the app goes to Accounts as its button does.
- Closing "Continue as ..." hides the prompt in every app for 7 days. Google
  decides how long its own stays away. Who signs out is not asked again in that
  tab.
- Transfert does not show it to who opens a link to download files.

## The data

| Tables                                                    | Hold                              |
| --------------------------------------------------------- | --------------------------------- |
| `user`, `session`, `account`, `verification`              | people, their role, how they sign in |
| `oauth_client`                                            | the apps, with a hash of their secret |
| `oauth_consent`                                           | who allowed what to which app     |
| `oauth_access_token`, `oauth_refresh_token`               | what apps were given              |
| `project`, `project_member`, `project_invitation`         | projects, their people, and who is invited |
| `jwks`                                                    | the keys that sign tokens         |
| `rate_limits`                                             | how often `/api/auth` was asked   |

## Why it is like this

- **Its own service:** one place to look after sign-in, whatever the app is
  built with. Fade has no database, and is a client like the others.
- **Apps can't register themselves:** only people with a role for it add them.
- **A role is asked for each time:** it is read with every call, so taking it
  back works at once. One that can't be read gives no right.
- **Nobody changes their own role:** the last admin can't be lost by mistake.
- **Apps are switched off, not deleted:** it can be undone. Nobody can sign in
  to one that is off, but who is already in stays in.
- **A role counts in Accounts only:** an admin sees nothing of what people keep
  in the apps.
- **Failing closed:** when a session can't be read, the answer is "not signed
  in".
