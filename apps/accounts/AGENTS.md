# Accounts

The one sign-in of every app, an OpenID Connect provider on Better Auth. It also
has the profile, the roles, the notifications and the credit.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/accounts db:migrate:local
pnpm -C apps/accounts dev        # http://localhost:3101
pnpm -C apps/accounts check
pnpm -C apps/accounts lint
pnpm -C apps/accounts test
pnpm -C apps/accounts test:e2e
pnpm -C apps/accounts test:studio  # every app at once, takes 14 GB of memory
```

## Copy from

| To make | Copy |
| --- | --- |
| a card with a field to save | `src/components/profile/NameCard.tsx` |
| a page of the settings | `src/routes/settings/security.tsx` |
| a change with its errors | `src/hooks/useAppChanges.ts` |
| a call for the pages of other apps | `src/routes/rpc/handles.ts` |
| a browser test of who is signed in | `tests/e2e/account.spec.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/auth.ts` | Better Auth and its plugins |
| `src/lib/roles.ts` | the roles, and what each may do |
| `src/lib/scopes.ts` | what each permission means, in words |
| `src/lib/news.ts` | notifications of every app |
| `src/lib/credit` | credit, and the payments at Stripe |
| `src/rpc` | the calls of its own pages |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/accounts/develop.md`.

## Careful

- A mistake here signs people out of every app. Change sign-in only when the
  task is about it.
- The issuer ends in `/api/auth`. Do not change that.
- The consent page sends its query string back unchanged: it is signed.
- A right is checked twice, in Better Auth and in `src/rpc`. Add it once, in
  `src/lib/roles.ts`, for both.
- A new page at the top level needs its name in `reservedHandles` of
  `packages/accounts-sdk/src/handle.ts`.
- Browser tests never reach Google. Take `test` from
  `tests/testings/without-google.ts`.
- `scripts/register-client.mjs` and `scripts/give-role.mjs` change the live
  database without `--local`. Always give `--local`.
