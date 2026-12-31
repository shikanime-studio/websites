# Design

The look, the shared components and the languages of every app, on Astryx.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

```sh
pnpm -C packages/design build:theme  # after a change to src/theme/studio.ts
```

## Careful

- Look in Astryx first (`@astryxdesign/core`). Then follow
  `apps/docs/docs/design/contribute.md` to add a component: the last step is its
  page in Docs.
- Names of components begin with `Studio`. Copy
  `src/components/state/StudioSteps.tsx` and its test.
- No Tailwind classes here: Tailwind does not read this package. Use classes in
  `src/parts.css`.
- No words, data or calls of one app. They come in as options.
- Never aim CSS at the inside of an Astryx component, and never use its `--_`
  variables.
- Colors come from `src/theme/studio.ts`. After a change, run `build:theme`, and
  commit the files that it writes.
- This package can't depend on `packages/config`, which is built on it.
