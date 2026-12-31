# Support

Where people write to the studio, and get their answer. It is small and follows
every rule, so it is the example for all other apps.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/support db:migrate:local
pnpm -C apps/support dev        # http://localhost:3110
pnpm -C apps/support check
pnpm -C apps/support lint
pnpm -C apps/support test
pnpm -C apps/support test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a page | `src/routes/tickets/$id.tsx` |
| a list that is read from the server | `src/components/tickets/OwnTickets.tsx` |
| a button that changes something | `src/components/tickets/SettleButton.tsx` |
| a rule with a database, and its test | `src/lib/tickets/tickets.ts` and `src/lib/tickets/tickets.spec.ts` |
| the words for errors | `src/hooks/useRefusal.ts` |
| limits and times | `src/lib/policy.ts` |
| a browser test | `tests/e2e/feedback.spec.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/tickets` | opens, reads, answers and closes tickets |
| `src/rpc/handlers.ts` | the calls of its own pages |
| `src/rpc/feedback.ts` | the call that pages of other apps make |
| `src/platform.ts` | the only file that names Cloudflare or `env` |
| `src/schema.ts` | the tables |
| `packages/support-sdk` | the contract |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/support/develop.md`.

## Careful

- Tickets hold what people wrote and their addresses. Keep none on the device,
  and write none to a log.
- The server checks who may read a ticket, in `src/lib/tickets/helpers.ts`.
  Every new call does too.
- The privacy page says how long tickets are kept. Change it with
  `TICKET_KEPT_FOR`.
