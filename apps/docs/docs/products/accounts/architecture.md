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
  ACC -->|One Tap| GOOGLE[Google]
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

## The data

| Tables                                                    | Hold                              |
| --------------------------------------------------------- | --------------------------------- |
| `user`, `session`, `account`, `verification`              | people and how they sign in       |
| `oauth_client`                                            | the apps, with a hash of their secret |
| `oauth_consent`                                           | who allowed what to which app     |
| `oauth_access_token`, `oauth_refresh_token`               | what apps were given              |
| `jwks`                                                    | the keys that sign tokens         |
| `rate_limits`                                             | how often `/api/auth` was asked   |

## Why it is like this

- **Its own service:** one place to look after sign-in, whatever the app is
  built with. Fade has no database, and is a client like the others.
- **Apps can't register themselves:** only the studio's own apps are clients.
- **Failing closed:** when a session can't be read, the answer is "not signed
  in".
