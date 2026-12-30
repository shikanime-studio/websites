---
sidebar_position: 3
sidebar_label: Sign-in
---

# Sign-in

Every studio app signs people in through one identity provider, the
[Accounts](./accounts/index.md) app at `accounts.shikanime.studio`. It is
separate from the sign-in of the private services: see [Identity and
secrets](../infrastructure/identity-secrets.md).

Accounts speaks OpenID Connect, and each app is a confidential client of it.

| App       | How it connects                                 | Where its session is |
| --------- | ----------------------------------------------- | -------------------- |
| Reiya     | better-auth, generic OAuth with PKCE            | its D1 database      |
| Sorties   | better-auth, generic OAuth with PKCE            | its D1 database      |
| Transfert | better-auth, generic OAuth with PKCE            | its D1 database      |
| Fade      | its own four routes, with PKCE                  | a signed cookie      |

The studio site, links and docs have no sign-in.

- **One tap.** Who is signed out sees a prompt of Accounts over the app, and is
  in after one tap, on the same page. See
  [Accounts architecture](./accounts/architecture.md#one-tap).
- **No shared cookie.** Each app has its own session on its own address. Signing
  out of one leaves the others.
- **One person, one row.** In the apps with a database, someone who comes back
  through Accounts is matched to an existing user by email.

How signing in goes step by step, how long tokens last and what is stored are in
[Accounts architecture](./accounts/architecture.md). Adding an app is in
[Register an app](./accounts/guides/register-an-app.md).

## What's next

- [Sign in to an app](https://accounts.shikanime.studio/guide/sign-in)
- [Register an app](./accounts/guides/register-an-app.md)
- [How sign-in works, step by
  step](./accounts/architecture.md#signing-in-to-an-app)
