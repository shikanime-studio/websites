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

The apps reach each other in the name of a person who allowed it. What an app
does [in its own name](#in-an-apps-own-name) is apart from that. A permission is
named after the app and what it lets others do.

| Permission       | Lets an app                      | Used by |
| ---------------- | -------------------------------- | ------- |
| `transfert.send` | send files, and revoke those     | Sorties |
| `boites.files`   | keep files, and open those       | no app yet |
| `accounts.projects.read` | see the projects of a person, and who is in them | Transfert |
| `accounts.projects.make` | make projects, and see and change those | Sorties |
| `accounts.people.find` | find people who agreed to it by name, to invite them | Sorties |
| `fade.projects.read` | see the projects that a person shares in Fade | none yet |
| `fade.projects.make` | make projects in Fade, and see and change those | none yet |

- It is asked apart from signing in, when someone first needs it.
- The token names the one app it is for, and is refused by the others. It lasts
  10 minutes.
- The app that is asked checks the token with the public keys of Accounts, and
  does not ask whether it still stands. So after removing the access under "Apps
  and websites", a token that was given can work for up to 10 minutes.

The names are in `packages/app/src/access/scopes.ts`, with what both sides need.

Accounts itself does ask whether the permission still stands, so with projects
removing the access counts at once.

### In an app's own name

Sometimes nobody is there to ask for, such as when a guest opens a link. An app
then asks with a token of its own, for a permission that the studio gave it when
it [was registered](./guides/register-an-app.md#register-it-with-the-script).

| Permission        | Lets an app                               | Used by    |
| ----------------- | ----------------------------------------- | ---------- |
| `accounts.notify` | tell people something                     | every app  |
| `accounts.handles.read` | ask who has a handle               | every app  |
| `boites.own`      | open the boxes that it made, for anyone   | no app yet |

`ownToken` in `packages/app/src/access/own-token.ts` gets one with the client
secret, and `appsOf` in `caller.ts` checks it. A token that a person gave an app
never counts as the app's own, nor the other way round.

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

## Notifications

Accounts keeps the news of every app, so each of them can show all of it.

```mermaid
sequenceDiagram
  participant S as Server of an app
  participant A as Accounts
  participant B as Bell, in any app
  S->>A: client secret
  A-->>S: a token for accounts.notify
  S->>A: tellNews: who, words in three languages, page
  A->>A: keep it for who uses the app and did not mute it
  B->>A: getNews, with the cookies of Accounts
  A-->>B: the last 50, and the muted apps
  B->>A: readNews, switchNews
```

- The app speaks in its own name, as the news is for others than who caused it.
  A token that a person gave it does not do.
- It names people by their Accounts id. Who never let the app use their account
  is left out without a word, so an app learns nothing from it. Letting Sorties
  send files with Transfert counts as using Transfert too.
- News has a key, such as `status/12`. Told again, it takes the place of the
  last and is new again, or is left out, as the app says.
- The answer to what someone did never waits for this, and never fails with it.
- The bell reads the list when a page opens, when someone comes back to the
  window, and when they open it. A device can show it with no app open too, as
  below.

### On the phone or computer itself

Someone can turn this on for a device, in the settings of Accounts. Accounts
alone does it for every app, so a device has one switch and shows news once.

```mermaid
sequenceDiagram
  participant W as Browser, with no app open
  participant A as Accounts
  participant P as Push service of the browser
  W->>P: subscribe, with the public key of Accounts
  P-->>W: an address
  W->>A: keepDevice: the address, the keys of the browser, the language
  Note over A: an app tells news
  A->>P: the words, sealed for this browser
  P->>W: wakes the service worker, which shows them
  W->>A: /news/{id}, when it is pressed
  A-->>W: marks it read, and leads to its page
```

- The push service of Google, Mozilla, Apple or Microsoft carries the message.
  It can't read the words: they are sealed with the keys of the browser
  ([RFC 8291](https://www.rfc-editor.org/rfc/rfc8291)).
- Accounts only sends to those four, whatever address a browser gives.
- The key that Accounts signs with ([RFC
  8292](https://www.rfc-editor.org/rfc/rfc8292)) comes from
  `BETTER_AUTH_SECRET`. After that secret changes, people have to turn this on
  again.
- A device belongs to a sign-in, so signing out of Accounts ends it. If someone
  never signed out, the first page of Accounts that is opened without them, such
  as the one to sign in, ends it too.
- An address that no longer works is deleted the first time it is used.
- The app that tells has its answer before anything is sent, and never fails
  with it. A device that is off gets the message for a day.

### By email

Someone can also have news sent to the address of their account. It is off until
they turn it on, and goes to an address only once it is verified.
`packages/email` does the sending, and an app that tells news does nothing for
it.

[Cloudflare Email Service](https://developers.cloudflare.com/email-service/)
sends them, through the binding `EMAIL`, from `news@shikanime.studio`. Its records
are at `cf-bounce.shikanime.studio`, apart from those that receive the mail of the
studio.

- The studio is on the free plan, which only reaches addresses that are [confirmed
  in Cloudflare](https://developers.cloudflare.com/email-service/configuration/destination-addresses/).
  The paid plan of Workers reaches anyone, with no change in the code.
- Turning it on sends a first email. If Cloudflare refuses the address, it stays
  off, and the page says why.
- The same news goes once a day at most, and someone gets 20 emails in 24 hours.
  The rest stays in the bell.
- An email leads to `/news/{id}`, which marks the news as read for who is signed
  in. It has no pictures, so nobody can tell whether it was opened.
- `/unsubscribe/{token}` ends them without a sign-in. The token holds the id of
  the person, signed with a key that comes from `BETTER_AUTH_SECRET`. It can do
  nothing else. Only a `POST` ends them, as mail programs open links by
  themselves. Their own button does that `POST` ([RFC
  8058](https://www.rfc-editor.org/rfc/rfc8058)).
- `sent_email` holds a hash of what was sent for a month, never the words or the
  address.

## The data

| Tables                                                    | Hold                              |
| --------------------------------------------------------- | --------------------------------- |
| `user`, `session`, `account`, `verification`              | people, their role, how they sign in |
| `oauth_client`                                            | the apps, with a hash of their secret |
| `oauth_consent`                                           | who allowed what to which app     |
| `oauth_access_token`, `oauth_refresh_token`               | what apps were given              |
| `project`, `project_member`, `project_invitation`         | projects, their people, and who is invited |
| `jwks`                                                    | the keys that sign tokens         |
| `news`, `muted_app`                                       | what the apps told, and who turned which off |
| `push_device`                                             | the browsers that show news with no app open |
| `sent_email`                                              | which emails went out, so that none goes twice |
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
