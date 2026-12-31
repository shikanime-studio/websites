---
position: 5
label: Databases
---

# Databases

No two apps share a database. Accounts, Boites, Fade, Links, Reiya, Sorties,
Support and Transfert each have one, a D1 database that only their own Worker
can open. What apps share is a few ids: one app owns the row, and the others
keep its id and ask the owner for the rest.

```mermaid
flowchart LR
  subgraph A["accounts"]
    AU[user]
    AC[oauth_client]
  end
  subgraph S["sorties"]
    SA[account]
    SF[sortie_project]
    SD[sortie_delivery]
    SS[sortie]
  end
  subgraph T["transfert"]
    TA[account]
    TT[transfer]
  end
  subgraph F["fade"]
    FA[account]
    FP[project]
    FM[project_member]
  end
  subgraph R["reiya"]
    RA[account]
    RE[event]
  end
  subgraph B["boites"]
    BU[person]
    BA[account]
    BB[box]
  end
  subgraph L["links"]
    LA[account]
    LP[page]
    LS[page_link_sortie]
  end
  subgraph U["support"]
    UA[account]
    UT[ticket]
  end
  BU -->|id| AU
  BA -->|account_id| AU
  BB -->|made_with| AC
  SA -->|account_id| AU
  TA -->|account_id| AU
  RA -->|account_id| AU
  UA -->|account_id| AU
  LA -->|account_id| AU
  LP -->|handle| AU
  LS -->|share_token| SS
  UT -->|writer_account_id, helper_account_id| AU
  FA -->|account_id| AU
  FM -->|person_id| AU
  SF -->|project_id| FP
  TT -->|sent_with| AC
  SD -->|transfer_id| TT
  SS -->|subject_key| RE
```

The studio site and Docs have no database. Fade's knows who is
signed in, the projects that people share, and the effects and presets that they
share by link or on the marketplace. Photos and edits stay on the device or in a
box of Boites.

Projects were in Accounts before, and kept their ids.

## Who owns what

One app owns each thing that several apps use. Only the owner changes it.

| Shared                     | Owner     | Table                                            | Known elsewhere by                          |
| -------------------------- | --------- | ------------------------------------------------ | ------------------------------------------- |
| People                     | Accounts  | `user`                                           | `user.id`, and `user.username` in addresses |
| Projects                   | Fade      | `project`, `project_member`                      | `project.id`                                |
| Shared effects and presets | Fade      | `shared_module`, `shared_module_version`         | nothing                                     |
| Apps                       | Accounts  | `oauth_client`                                   | `oauth_client.client_id`                    |
| Notifications              | Accounts  | `news`, `muted_app`, `push_device`, `sent_email` | nothing, as apps only send them             |
| Conventions                | Reiya     | `event`                                          | `event.slug`                                |
| Files behind a link        | Transfert | `transfer`, `transfer_file`                      | `transfer.id`                               |

Everything else belongs to one app and stays in it. One table looks shared and
isn't: Reiya and Sorties each have a `character`, with no link between them.

## Relations between apps

No database can check these. Each column holds the id of a row in another app,
which may be gone, so the code that reads it handles that.

| Column                                                                                                         | Points at                                                                | When the other row is gone                                             |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `account.account_id` in Boites, Fade, Reiya, Sorties, Support and Transfert, where `provider_id` is `accounts` | `user.id` of Accounts                                                    | the app keeps its own row of the person                                |
| `person.id` in Boites                                                                                          | `user.id` of Accounts                                                    | the row and the files stay                                             |
| `ticket.writer_account_id`, `ticket.helper_account_id` in Support                                              | `user.id` of Accounts                                                    | the ticket stays, with the name they had                               |
| `box.made_with` in Boites                                                                                      | `oauth_client.client_id` of Accounts                                     | the box stays, and no other app opens it                               |
| `sortie_project.project_id` in Sorties                                                                         | `project.id` of Fade                                                     | the row stays, and the link leads to a project without its shared part |
| `sortie_project.members` in Sorties                                                                            | `user.id` of Accounts, in JSON                                           | they are not led to the project                                        |
| `project_member.person_id` in Fade                                                                             | `user.id` of Accounts                                                    | the row stays, with the name that it was given                         |
| `transfer.sent_with` in Transfert                                                                              | `oauth_client.client_id` of Accounts                                     | the transfer stays                                                     |
| `credit_entry.client_id` in Accounts                                                                           | `oauth_client.client_id`, in the same database but without a foreign key | the row stays, as it says what was paid for                            |
| `credit_entry.stripe_payment_id` in Accounts                                                                   | a payment at Stripe                                                      | the row stays                                                          |
| `news.client_id`, `muted_app.client_id` in Accounts                                                            | `oauth_client.client_id`, in the same database but without a foreign key | news goes after three months, the choice stays                         |
| `sortie_delivery.transfer_id` in Sorties                                                                       | `transfer.id` of Transfert                                               | the row stays, as Transfert doesn't tell                               |
| `sortie_subject.subject_key` in Sorties                                                                        | `event.slug` of Reiya, where `client_id` is `reiya`                      | the sortie opens, and says that Reiya does not have it any more        |

How each is asked for:

- **Public data**, such as the card of a convention, is asked for without
  anyone's name.
- **What belongs to a person** takes a permission that they give once in
  Accounts. See [Accounts
  architecture](./accounts/architecture.md#using-another-app-for-someone).

## One person in several databases

Each app that signs people in has its own `user` row for a person, with an id of
its own. That id means nothing in another app. The way from one to the other is
`account`:

```mermaid
erDiagram
  accounts_user ||--o{ app_account : "id = account_id"
  app_user ||--o{ app_account : "id = user_id"
  accounts_user {
    text id "the person, for every app"
    text email
  }
  app_account {
    text provider_id "accounts"
    text account_id "id in Accounts"
    text user_id "id in this app"
  }
  app_user {
    text id "the person, in this app only"
    text email
    text name "a copy"
    text image "a copy"
  }
```

- **Between apps**, send the id in Accounts, never the app's own.
- **Inside an app**, point at its own `user`, so that the database can check it.
- **The first sign-in** makes the `user` row, or takes the one with the same
  email. It copies the name and the picture. A later change in Accounts does not
  reach the copy. In Transfert, the first files that another app sends for
  someone do the same.
- **A permission** to use another app is one more `account` row of the same
  person. Its `provider_id` is `accounts-` and the name of the permission, such
  as `accounts-files`.
- **Google** is an `account` row too: in Accounts to sign in, in Sorties to read
  a calendar, and in Boites to keep files in a Google Drive.

## The tables that every app has

Better Auth signs people in, and chose these names and columns.

| Table          | Holds                                     | Points at |
| -------------- | ----------------------------------------- | --------- |
| `user`         | a person                                  |           |
| `session`      | where they are signed in                  | `user`    |
| `account`      | how they are known elsewhere, with tokens | `user`    |
| `verification` | short-lived values of a sign-in           |           |
| `rate_limits`  | how often sign-in was asked               |           |

In Accounts, `user` and `session` have more columns, for roles and for people
who are banned. `user.username` there is the handle of a person, the same in
every app.

## The tables of each app

**Points at** lists the foreign keys. A row that others point at can't be
deleted, except where it says "goes with": then the row goes when the other one
does.

### Accounts

| Table                    | Holds                                      | Points at                           |
| ------------------------ | ------------------------------------------ | ----------------------------------- |
| `news`                   | what an app told someone                   | goes with `user`                    |
| `muted_app`              | an app that someone turned off             | goes with `user`                    |
| `credit_entry`           | what was paid ahead, used or refunded      | goes with `user`                    |
| `user_settings`          | what someone chose for their account       | goes with `user`                    |
| `push_device`            | a browser that shows news with no app open | goes with `user` and with `session` |
| `sent_email`             | that an email went out, for a month        | `user.id`, without a foreign key    |
| `oauth_client`           | an app                                     | `user`                              |
| `oauth_consent`          | who allowed what to which app              | `oauth_client`, `user`              |
| `oauth_access_token`     | what an app was given                      | `oauth_client`, `user`, `session`   |
| `oauth_refresh_token`    | how it gets a new one                      | `oauth_client`, `user`, `session`   |
| `oauth_resource`         | what a token can be for                    |                                     |
| `oauth_client_resource`  | which app may ask for which                | `oauth_client`, `oauth_resource`    |
| `oauth_client_assertion` | proofs of an app, used once                |                                     |
| `jwks`                   | the keys that sign tokens                  |                                     |

When a session ends, its tokens stay, and their `session_id` becomes empty. See
[Accounts architecture](./accounts/architecture.md#the-data).

### Boites

| Table               | Holds                                                          | Points at                        |
| ------------------- | -------------------------------------------------------------- | -------------------------------- |
| `person`            | someone by their id in Accounts, and since when they have room |                                  |
| `box`               | files that belong together                                     | `person`                         |
| `entry`             | a file or a folder                                             | `box`                            |
| `content`           | bytes in R2                                                    | `box`                            |
| `upload`            | a file on its way                                              | `box`                            |
| `upload_part`       | a part of it that has arrived                                  | goes with `upload`               |
| `retention`         | versions that an app wants kept                                | `box`                            |
| `retention_content` | which ones                                                     | goes with `retention`; `content` |

`folder_id`, `entry_id` and `replaced_content_id` hold ids without a foreign key,
and so does `content_id` of `entry`: what they name may be `root`, on its way or
gone. See [Boites architecture](./boites/architecture.md#the-data).

### Fade

| Table                   | Holds                                                                      | Goes away                       |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------------- |
| `project`               | a synced or shared project: its name                                       | when its owner deletes it       |
| `project_member`        | who is in it, and what they may do                                         | with `project`                  |
| `project_invitation`    | an address that is invited                                                 | with `project`, or in 14 days   |
| `shared_module`         | an effect or a preset that someone shares, and whether it is still offered | with `user`                     |
| `shared_module_version` | it as it was sent once, and what an admin said                             | with `shared_module`, or `user` |
| `shared_module_report`  | what someone found wrong with it, until an admin looked                    | with `shared_module`, or `user` |

### Reiya

| Table              | Holds                                 | Points at                         |
| ------------------ | ------------------------------------- | --------------------------------- |
| `maker`            | an artist or a circle                 |                                   |
| `item`             | merch                                 | `maker`, `category`               |
| `series`           | a work that merch is from             |                                   |
| `character`        | a character                           |                                   |
| `event`            | a convention                          |                                   |
| `category`         | a kind of merch                       |                                   |
| `event_maker`      | who has a booth where                 | `event`, `maker`                  |
| `item_series`      | what merch is from                    | `item`, `series`                  |
| `user_maker`       | who follows an artist                 | `user`, `maker`                   |
| `user_series`      | who follows a work                    | `user`, `series`                  |
| `user_character`   | who follows a character               | `user`, `character`               |
| `character_series` | which character is in what            | `character`, `series`             |
| `character_name`   | words of the names, for the search    | `character`                       |
| `series_name`      | words of the names, for the search    | `series`                          |
| `source`           | where series and characters come from |                                   |
| `source_entry`     | what a source said of one thing       | `source`, `series` or `character` |
| `source_run`       | each time a source was read           | `source`                          |
| `vote`             | a vote for merch, or against          | `user`, `item`                    |

`item.price` names its currency first: `JPY 1500`, or `JPY 1500-3000`.
See [Reiya architecture](./reiya/architecture.md#the-data).

### Sorties

| Table                  | Holds                                          | Points at                                  |
| ---------------------- | ---------------------------------------------- | ------------------------------------------ |
| `sortie`               | a sortie                                       | `user`, as who runs it                     |
| `sortie_subject`       | what it is about, in another app               | `sortie`                                   |
| `sortie_attendee`      | who joined by the link                         | `sortie`, `user`                           |
| `sortie_cast`          | who is on the call sheet, from before          | `sortie`, `user` when they have an account |
| `sortie_invite`        | a link that gives a role, from before          | `sortie`, `user`                           |
| `sortie_photo`         | photos from before Transfert                   | `sortie`, `user`                           |
| `sortie_character`     | who is photographed, from before               | `sortie`, `character`                      |
| `character`            | a character, from before                       | `series`, when it has one                  |
| `series`               | the work that it comes from, from before       |                                            |
| `sortie_calendar`      | when a calendar was read                       | goes with `sortie`; `user`                 |
| `sortie_busy_time`     | a busy time                                    | goes with `sortie_calendar`                |
| `sortie_delivery`      | files sent with Transfert                      | goes with `sortie`; `user`                 |
| `sortie_project`       | its project in Fade, from before               | goes with `sortie`; `user`                 |
| `photographer_profile` | the public page of a photographer, from before | `user`                                     |

See [Sorties architecture](./sorties/architecture.md#the-data).

### Support

| Table            | Holds                                                   | Points at |
| ---------------- | ------------------------------------------------------- | --------- |
| `ticket`         | what someone wrote about, its state, who looks after it |           |
| `ticket_message` | one message of a ticket                                 | `ticket`  |

`sent_from` names an app of the studio in words, not its client in Accounts. See
[Support architecture](./support/architecture.md#the-data).

### Transfert

| Table                | Holds                                        | Points at                                                |
| -------------------- | -------------------------------------------- | -------------------------------------------------------- |
| `transfer`           | a link to files                              | `user`                                                   |
| `transfer_file`      | a file behind it                             | goes with `transfer`                                     |
| `transfer_recipient` | who it was emailed to                        | goes with `transfer`                                     |
| `file_request`       | a link where others send files               | `user`                                                   |
| `received_transfer`  | that a transfer came by one, and who sent it | goes with `transfer`. `file_request`, until that is gone |
| `sent_email`         | that an email went out, for a month          | `user.id` of Accounts, without a foreign key             |

See [Transfert architecture](./transfert/architecture.md#the-data).

## Link a table to another app

1. Find the owner of the thing in [Who owns what](#who-owns-what). When it isn't
   there, choose one app to own it, and add it.
2. Keep the id only. Copy something else only when a page must still show it
   while the other app doesn't answer.
3. Say in a comment on the column which app the id belongs to.
4. Check what the other app answers with a schema, and handle a row that is
   gone.
5. Add the column to [Relations between apps](#relations-between-apps), in the
   same pull request.

How to name tables and store dates, choices and people is in the
skill [change-database](https://github.com/shikanime-studio/websites/blob/main/.claude/skills/change-database/SKILL.md).

## When a free limit is reached

The studio stays on Cloudflare's free plan. D1 reads 5 million rows and writes
100,000 a day for all apps together, and Workers AI has 10,000 neurons a day.
Past that, both refuse until midnight UTC. Nothing works around it: every app
says **The service is out of capacity**, and when it works again.

- `capacityIn` of `packages/std/src/out-of-capacity.ts` finds it in an error,
  however often that was wrapped.
- `answerRpc` then answers with status 503 and `Retry-After`. A page takes it for
  no answer: it shows the copy that it has, and sends changes again later.
- `toWords` of `packages/foundation/src/failure.ts` has the words. A new error
  needs none of its own for it, as long as it keeps its cause or its message.
- What was refused isn't paid for with credit.

R2 has no such limit: past 10 GB it bills. The limits `limit-studio-*` of
`packages/flags` stop it before.

Past 100,000 requests a day, Cloudflare answers with an error page of its own,
number 1027, before any app is asked. Only a page that is open already can say
it in the words above.

## What's next

- [Sign-in](./identity-mesh.md)
- [How the apps are built](./shared-parts.md)
- [Hosting on Cloudflare](./cloudflare.md)
