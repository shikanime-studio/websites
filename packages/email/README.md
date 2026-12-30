# @shikanime-studio/email

Writes the emails of the studio and sends them, for the server of any app. It
knows nothing of notifications: Accounts sends those with it.

| Module     | Gives                                                               |
| ---------- | ------------------------------------------------------------------- |
| `Email`    | `Email`, and `Address`: one address, and never two                  |
| `Letter`   | `make`: the HTML and the plain text of an email, in the studio's look |
| `Mailer`   | the service that sends, `layerCloudflare`, and `layerMemory` for tests |
| `Outgoing` | `once`: sends nothing twice, and not too much for one person        |

`@shikanime-studio/email/tables` is the table that `Outgoing` needs.

## Send one

```ts
const mailer = yield* Mailer.Mailer;
const to = yield* Schema.decodeUnknownEffect(Email.Address)(written);

yield* Outgoing.once(
  db,
  { key: `link/${id}/${to}`, person: sender.id, most: 50 },
  mailer.send({
    to,
    from: { name: "Shikanime Studio", email: ourAddress },
    replyTo: sender.address,
    subject,
    ...Letter.make({ language, app, title, paragraphs, action, notes }),
  }),
);
```

- For several people, call it for each. Everyone gets an email of their own, so
  nobody sees who else did. `Effect.forEach` with `Effect.result` says how each
  went.
- Everything in a `Letter` is plain text, so what people wrote can't become HTML.
- `once` fails with `AlreadySent` for a key that went out in the last 30 days,
  and with `TooMany` when `most` counted for that person in 24 hours. An email
  that did not go can be sent again.
- `Mailer` fails with `Refused` when the address takes nothing from us, and with
  `Unavailable` when the service did not take it now. That one was taken doesn't
  say that it arrived.
- `unsubscribe` is a page of the app that ends such emails with a `POST`, without
  a sign-in. Give it for everything that people didn't ask for one by one.

## Wire an app

1. Export the table from `src/schema.ts`, and make a migration:

   ```ts
   export { sentEmails } from "@shikanime-studio/email/tables";
   ```

2. Give the Worker its service in `wrangler.jsonc`, and use
   `Mailer.layerCloudflare(env.EMAIL)`:

   ```json
   { "send_email": [{ "name": "EMAIL" }] }
   ```

[Cloudflare Email Service](https://developers.cloudflare.com/email-service/) is
set up for `shikanime.studio`. On the free plan it only reaches addresses that are
confirmed in Cloudflare, and `Mailer` fails with `Refused` for any other. The paid
plan of Workers reaches anyone. Another service is one more layer of `Mailer`.

`vite dev` sends nothing: it writes each email to a file, and says where.
