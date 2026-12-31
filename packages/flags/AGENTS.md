# Flags

Feature flags, plans and limits, on Cloudflare Flagship.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- The limits of each plan are the table in `src/plans.ts`. Add a line there, and
  its words to Accounts: `usage.<limit>` and `usage.<limit>Hint`.
- The fallback of a flag is what holds in an outage. Pick the safe value, not
  the new one.
- Resolve flags on the server only.
- Do not raise a number in `studioLimits`: it keeps the studio within what is
  free.
- A `namespace_id` in `ratelimits` is used once in the whole studio. The table
  in `README.md` lists them.
- Never run `wrangler flagship` without `--local`, unless asked: it changes the
  live flags.
