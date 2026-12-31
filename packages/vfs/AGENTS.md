# VFS

One way to files: folders, the storage of the browser, Google Drive and Boites.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- Every place follows the laws in `src/testings/laws.ts`. A new one runs them in
  its spec, with `describeLaws`.
- Never weaken a law so that a place passes. Files of people are lost that way.
- A write is all or nothing. `replace` with `over` refuses when the file changed
  meanwhile.
- A file that waits in an outbox can be the only copy. Never clear one.
