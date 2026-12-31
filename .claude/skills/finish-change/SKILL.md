---
name: finish-change
description:
  Use when the code is done, to run the checks, update the docs, commit and
  open the pull request.
---

# Finish a change

Do all of it, in this order.

1. **Check** each folder that you changed. Repair what fails, then run only that
   again.

   ```sh
   pnpm -C apps/support check
   pnpm -C apps/support lint
   pnpm -C apps/support test
   pnpm -C apps/support test:e2e
   ```

   After a change in `packages/`, also check who uses it:
   `pnpm --filter "...@shikanime-studio/<package>" check`.

2. **Docs**, in the same pull request:

   | You changed                      | Also change                                 |
   | -------------------------------- | ------------------------------------------- |
   | what people can do in an app     | `apps/<app>/guide`, and the skill `whats-new` |
   | how an app is built or set up, or what its calls answer | `apps/docs/docs/products/<app>` |
   | how to run it                    | its `README.md`                             |
   | what is kept about people        | the privacy page, in three languages        |
   | a path that an `AGENTS.md` names | that `AGENTS.md`                            |

   Whoever uses the app sees something new, even one word on a screen? Then the
   guide and the note in **News** are part of the change. Do not ask whether to
   write them. If you can't take a picture, write the note without one, and say
   so in the pull request.

3. **Format**: `nix fmt` for everything, `nix fmt -- <files>` for only some. It
   also finds Markdown lines over 80 characters, which you wrap yourself. Rows
   of a table may be longer. Without Nix, say so in the pull request.

4. **Look at the diff**: `git diff`. Take out what the task did not ask for.

5. **Commit** on a branch, never on `main`.

   ```text
   Show when a ticket was answered

   People could not tell a new answer from an old one.

   Design:

   - The day stands beside the name, as in the other lists.

   Related: #123
   ```

6. **Open the pull request**, with the title of the commit, and:

   ```md
   # Why

   ## What

   ## Verification

   ## References
   ```

   Under Verification, write the commands that you ran and what they said. If
   one failed or was not run, say that too.

Do not merge, deploy, or push to `main` or `live` by yourself.

## Commit style

- Plain-text title with a capital letter. No prefix: not `feat:`, not
  `fix(fade):`
- Body says why, with labels: `Design:`, `Related:`, `Closes #`
- Keep Markdown lines wrapped at 80 columns, and run `nix fmt` before shipping
- Bot PRs: the reviewer takes the lead. The bot author never acts on review
  comments, so apply the verdict at review time (merge clean PRs, fix or close
  broken ones) instead of commenting and waiting

## Protect `main`

- One approving review
- Linear history: rebase on `main`, no merge commits in it
- Signed commits
- Squash or rebase merge only
