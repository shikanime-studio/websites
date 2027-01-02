# Modules

Runs code that nobody here has read.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- This is a security wall. The code of a module runs only in the worker in the
  seal. Never run it in the page, and never use `eval`, `new Function` or an
  `import` of it.
- Never give a module a page of its own, not even in the seal.
- What is in `src/sealed` and `src/written.ts` runs beside the module, which can
  change it. Check nothing there: check it in `src/running.ts`,
  `src/internal/calls.ts` or the contract.
- Everything that tells something of a person, or changes something of theirs,
  goes through the gate. A new one is a new capability.
