# @shikanime-studio/eslint-config

The lint contract for this repo, in one place. Every app and package used to
carry its own copy of the same preset, so the same rule was switched off slightly
differently in each and drift was invisible.

```ts
import { defineConfig } from "@shikanime-studio/eslint-config";

export default defineConfig({ router: true });
```

## Options

| Option       | Meaning                                                                               |
| ------------ | ------------------------------------------------------------------------------------- |
| `router`     | TanStack Router app: adds the route plugin and its two consequences. Implies `react`. |
| `react`      | React app: enables the JSX a11y and React Compiler rules.                             |
| `astro`      | Astro app.                                                                            |
| `manifest`   | `"app"` (default) or `"library"`. The two layouts order `scripts` differently.        |
| `formatters` | Prettier-backed formatting for CSS/JSON/Markdown. On by default.                      |
| `ignores`    | Extra generated directories this project must skip.                                   |
| `overrides`  | Project-specific config appended last.                                                |

## What it decides for you

- Generated files (`routeTree.gen.ts`, `worker-configuration.d.ts`) are not linted.
  A generator's own `eslint-disable` header is not this repo's choice.
- Route files may export `Route` beside their component. That is TanStack
  Router's contract, not a fast-refresh mistake.
- CSS keeps double quotes, matching every `@import` in the repo.
- `package.json` key order is declared rather than left to the preset, whose
  order is a VS Code extension manifest's.
- Dependencies must reference the catalog. `pnpm/json-enforce-catalog` runs on
  every `package.json`, so a version typed by hand — or a merge that reintroduced
  one — fails lint instead of drifting from the catalog silently. pnpm's own
  `catalogMode` only governs `pnpm add`, so it cannot catch that.
- `tsconfig.json` key order is left alone: the preset and the repo's formatter
  disagree about it, and letting either win means one rewrites what the other
  just checked.

## Adding a project

Add `"@shikanime-studio/eslint-config": "workspace:*"` to `devDependencies`, then
create an `eslint.config.ts` with only the options that make the project
different. If you find yourself overriding a rule, check whether the shared
config should offer an option instead.
