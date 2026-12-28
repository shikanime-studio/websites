---
sidebar_position: 3
sidebar_label: Architecture
---

# Accounts: architecture

Accounts is an OpenID Connect provider. The other apps are its clients.

```mermaid
flowchart LR
  subgraph apps["Apps"]
    FADE[Fade]
    HIKARI[Hikari]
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

An app may ask for `openid`, `profile`, `email` and `offline_access`. The
discovery document is at `/api/auth/.well-known/openid-configuration`.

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
| `jwks`                                                    | the keys that sign tokens         |
| `rate_limits`                                             | how often `/api/auth` was asked   |

## Why it is like this

- **Its own service:** one place to look after sign-in, whatever the app is
  built with. Fade has no database, and is a client like the others.
- **Apps can't register themselves:** only people with a role for it add them.
- **A role is asked for each time:** it is read with every call, so taking it
  back works at once. One that can't be read gives no right.
- **Nobody changes their own role:** the last admin can't be lost by mistake.
- **Apps are switched off, not deleted:** it can be undone. Nobody can sign in to
  one that is off, but who is already in stays in.
- **A role counts in Accounts only:** an admin sees nothing of what people keep
  in the apps.
- **Failing closed:** when a session can't be read, the answer is "not signed
  in".
