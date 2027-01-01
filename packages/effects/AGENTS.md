# Effects

Turns effects that people write in TypeScript into shaders, without running
their code.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- This is a security wall. Code that people wrote is read, step by step, and
  never run. Never use `eval`, `new Function` or an `import` of it.
- Do not add a name to `Globals` in `src/sealed/reach.ts` unless the task asks
  for it. It is what such code can reach.
- What `src/fade.ts` offers stays: effects that people saved use it.
- What is in `own` comes with Fade. After a change there, run
  `pnpm -C packages/effects test -u`: it writes `packages/images/src/engine/made`.
- A folder in `listed` is named after its id, for good. Its sliders keep their
  names.
- At the defaults of its sliders, an effect changes nothing. A test checks it.
