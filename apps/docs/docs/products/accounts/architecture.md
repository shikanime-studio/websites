---
position: 3
label: Architecture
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
app has its own cookie.

| What          | Lasts      |
| ------------- | ---------- |
| Code          | 10 minutes |
| Access token  | 1 hour     |
| Refresh token | 30 days    |

An app may ask for `openid`, `profile`, `email` and `offline_access`, and for
the permissions below that it was registered with. The
discovery document is at `/api/auth/.well-known/openid-configuration`.

## Signing out

Signing out of one app signs out of Accounts, and of every other app that came
from the same session of Accounts. That is the one of this browser: other devices
stay signed in.

```mermaid
sequenceDiagram
  participant B as Browser
  participant F as Fade
  participant A as Accounts
  participant R as Every app of the session
  B->>F: sign out
  F->>A: /rpc/session-end, with the session
  A->>A: ends it, and takes its tokens back
  A->>R: /api/auth/session-ended, signed
  R->>R: ends the sessions that came from it
  A-->>F: done
  F-->>B: signed out
```

- An app keeps which session of Accounts each of its own came from, in
  `session.accounts_session_id`. The identity token says so, as `sid`.
- What Accounts sends the apps is
  [OpenID Connect Back-Channel Logout](https://openid.net/specs/openid-connect-backchannel-1_0.html),
  which the provider of Better Auth does by itself. It goes to the
  `backchannel_logout_uri` of each client, once, and waits 5 seconds at most. An
  app that does not answer keeps its session until that ends.
- Accounts is asked first. When it can't be reached, nothing has ended, and the
  app says that signing out failed.
- Signing out in Accounts, on the studio's site, or of another device in
  `/settings/security` goes the same way.

`oneSession` of `packages/foundation` is the app's side, and `studioAuth` adds it.

## Using another app for someone

The apps reach each other in the name of a person who allowed it. What an app
does [in its own name](#in-an-apps-own-name) is apart from that. A permission is
named after the app and what it lets others do.

| Permission             | Lets an app                                          | Used by       |
| ---------------------- | ---------------------------------------------------- | ------------- |
| `transfert.send`       | send files, email their link, and revoke those       | Fade, Sorties |
| `boites.files`         | keep files, and open those                           | Fade, Transfert |
| `accounts.people.find` | find people who agreed to it by name, to invite them | Sorties       |
| `sorties.about.read` | see the sorties of a person that are about a thing of that app | Reiya |
| `sorties.files.send` | see which sorties a person is on, and send files to everyone on one | Fade |
| `sorties.plan` | plan a sortie that is theirs | Fade, Reiya |
| `links.sorties.show` | show sorties on the page of links of a person, and see whether they are there | Sorties |

- It is asked apart from signing in, when someone first needs it.
- The token names the one app it is for, and is refused by the others. It lasts
  10 minutes.
- The app that is asked checks the token with the public keys of Accounts, and
  does not ask whether it still stands. So after removing the access under "Apps
  and websites", a token that was given can work for up to 10 minutes.

The names are in `packages/sdk/src/scopes.ts`, with what both sides need.

Accounts itself does ask whether the permission still stands, so when an app
looks for people, removing the access counts at once.

### Assistants

Assistants from elsewhere, such as Claude and ChatGPT, sign in here too, to use
an app that someone has open. Each app has a permission for that, such as
`fade.assistant`, and an address that the token is for, such as
`https://fade.shikanime.studio/mcp`.

- They have no secret and are not registered by hand. Each shows a page on the
  site of its maker that says who it is, and where it may be sent back to. This
  is a [Client ID Metadata
  Document](https://modelcontextprotocol.io/specification/draft/basic/authorization).
- Only those on the list in `packages/sdk/src/assistants.ts` are let in. No
  other page is read, and no redirect is followed.
- They can get signing in and the permissions of assistants, and never what an
  app may do in another.
- `/consent` names the assistant, and says where the answer goes. That matters
  for one that runs on the device, as any program there can show the same page.
- Our own program on someone's computer signs in once for all apps, as
  `studio-programs`. Its permission is `accounts.local`, for an address of its
  own, `/programs`, that every app takes. `/rpc/local-key` gives it and the tabs
  of the same person a key, by which they know each other without a server. See
  [what the sign-in gives](../../../../../packages/companion/README.md#what-the-sign-in-gives).
- How the address works is in
  [mcp](../../../../../packages/mcp/README.md#connect-to-an-app-by-its-address).

### In an app's own name

Sometimes nobody is there to ask for, such as when a guest opens a link. An app
then asks with a token of its own, for a permission that the studio gave it when
it [was registered](./guides/register-an-app.md#register-it-with-the-script).

| Permission              | Lets an app                             | Used by    |
| ----------------------- | --------------------------------------- | ---------- |
| `accounts.notify`       | tell people something                   | every app  |
| `accounts.handles.read` | ask who has a handle                    | every app  |
| `accounts.roles.read`   | ask what someone is | Fade |
| `accounts.credit.take`  | take from the [credit](#credit) of someone | Boites |
| `boites.own`            | open the boxes that it made, for anyone | no app yet |

`ownToken` in `packages/sdk/src/own-token.ts` gets one with the client
secret, and `appsOf` in `caller.ts` checks it. A token that a person gave an app
never counts as the app's own, nor the other way round.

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
  S->>A: tellNews: who, words in every language, page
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
- What one person sends another goes by `tellHolder`, with a handle in place of
  an id. It reaches who has the handle even if they never used the app, unless they
  muted it, and answers `told`, `muted` or `nobody`. The app does not learn who
  that is.
- News has a key, such as `status/12`. Told again, it takes the place of the
  last and is new again, or is left out, as the app says.
- The answer to what someone did never waits for this, and never fails with it.
- The bell reads the list when a page opens, when someone comes back to the
  window, and when they open it. A device can show it with no app open too, as
  below.

### On the phone or computer itself

Someone can turn this on for a device, in the settings of any app. Accounts alone
does it for every app, so a device shows news once. A browser only lets a page of
Accounts turn that on, so another app opens `/device-news` in a small window,
which closes once it is done. Whether it is on, turning it off, and the choice
of news by email are asked at `/rpc/news-places` with the cookies of Accounts, as
the bell does at `/rpc/news`.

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
- Turned off in another app, it ends in Accounts at once. The browser forgets its
  address when it next opens a page of Accounts.
- An address that no longer works is deleted the first time it is used.
- The app that tells has its answer before anything is sent, and never fails
  with it. A device that is off gets the message for a day.

### By email

Someone can also have news sent to the address of their account. It is off until
they turn it on, and goes to an address only once it is verified.
`packages/email` does the sending, and an app that tells news does nothing for
it.

[Cloudflare Email Service](https://developers.cloudflare.com/email-service/)
sends them, through the binding `EMAIL`, from `news@shikanime.studio`. Its
records are at `cf-bounce.shikanime.studio`, apart from those that receive the
mail of the studio.

- The studio is on the free plan, which only reaches addresses that are
  [confirmed in
  Cloudflare](https://developers.cloudflare.com/email-service/configuration/destination-addresses/).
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

## Credit

An experiment, in Stripe's test mode: someone adds credit, and the apps take
from it for what goes past what is free. It is there only for who the flag
`pay-as-you-go` names.

```mermaid
sequenceDiagram
  participant P as Page of Accounts
  participant A as Accounts
  participant S as Stripe
  participant B as Server of an app
  P->>A: addCredit: 5, 10 or 20 euros
  A->>S: start a payment, for the id of the person
  S-->>A: where it is taken
  A-->>P: go there
  P->>S: pay
  S->>A: paid, signed
  A->>A: add it, once
  B->>A: takeCredit: who, how much, a key
  A-->>B: what is left, or not enough
  B->>B: do the work
  opt it failed
    B->>A: returnCredit: the same key
  end
```

- **Asked first:** an app takes the credit before it does the work, so nobody
  owes anything and there is no bill. At zero, it stops.
- **Counted here:** Stripe has credits of its own, which it takes off only when
  an invoice is closed. They can't stop anyone in time.
- **Only added to:** `credit_entry` says in each row what is left after it. One
  statement reads the last row and adds the next, so two uses at the same time
  never spend the same credit.
- **Once each:** a payment is named after its session at Stripe, and a use after
  the key that the app gives it. What is told twice counts once.
- **Refunds** are made in Stripe's dashboard, and Accounts takes them off. What
  is left can then be below zero, when it was used already.
- **In any order:** Stripe can tell of a refund before its payment. It gets a
  409 then, and says it again later.
- **No real money:** a key that isn't one of the test mode is never sent, and
  what Stripe says of real money is refused. Opening it takes a change in the
  code.
- **What Stripe learns:** the id of the person here and the amount. Whatever
  else it knows, they typed on its page.
- **Not handled yet:** a payment that someone disputes with their bank.

The prices are in `packages/accounts-sdk/src/prices.ts`.

## The data

| Tables                                       | Hold                                           |
| -------------------------------------------- | ---------------------------------------------- |
| `user`, `session`, `account`, `verification` | people, their role, how they sign in           |
| `oauth_client`                               | the apps, with a hash of their secret, and the assistants that were let in |
| `oauth_resource`                             | the addresses that tokens are for              |
| `oauth_consent`                              | who allowed what to which app                  |
| `oauth_access_token`, `oauth_refresh_token`  | what apps were given                           |
| `jwks`                                       | the keys that sign tokens                      |
| `news`, `muted_app`                          | what the apps told, and who turned which off   |
| `push_device`                                | the browsers that show news with no app open   |
| `credit_entry`                               | what was paid, used and refunded, and what is left |
| `sent_email`                                 | which emails went out, so that none goes twice |
| `rate_limits`                                | how often `/api/auth` was asked                |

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
