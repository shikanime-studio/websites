# Config

How every workspace is built, linted and tested.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- A change here reaches every app and package. After one, run `pnpm -r check`
  and `pnpm -r lint`.
- A lint rule of ours is a file with a test: copy `src/named-failure.ts` and
  `src/named-failure.spec.ts`. The message says what to write instead.
- `src/lint-rules.ts` names every rule. Do not add a preset, or a plugin.
- Do not loosen a rule so that some code passes. Repair the code.
- `src/workspaces.ts` lists the scripts that each workspace has. A new script
  for all goes there first.
- `src/agents.ts` checks every `AGENTS.md` and every skill: that the paths and
  commands in them exist.
