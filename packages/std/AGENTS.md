# Std

General helpers that Effect and the platform do not have. It is under every
other package.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- Look in Effect first. What is there is used from there, and is not wrapped
  here.
- A helper goes in once two folders need it.
- It knows only Effect: no React, no page, no app. What needs a browser goes in
  `src/browser.ts`.
- Copy `src/day.ts` and `src/day.spec.ts`. Then add a line to `src/index.ts` and
  to the table in `README.md`.
