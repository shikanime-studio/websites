# Foundation

What every app starts from: sign-in, header, settings, legal pages, error words,
search and notifications.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- Every app shows what you change here. Look at two of them, one on a phone, and
  run their browser tests.
- The words are in three languages, and every app shows them.
- Entries that end in `server`, and `src/auth/server.ts`, are for Workers. Never
  import them in a component.
- The legal texts are in `src/legal/texts`. Change them only when the task says
  what they should say, in all three languages, with the date.
- To add an entry, add it to `exports` in `package.json` and to the table in
  `README.md`.
