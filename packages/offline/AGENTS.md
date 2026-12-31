# Offline

Opens an app without a connection, with a service worker.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- The worker never keeps what `/api` and `/rpc` answer: that belongs to one
  person.
- Nothing of a library goes in the worker. Every visitor downloads it.
- `src/worker.ts` is for a service worker, and has types of its own in
  `tsconfig.worker.json`. `check` runs both.
- A mistake can leave people with an old version for good. Run
  `pnpm -C apps/support test:offline` after each change.
