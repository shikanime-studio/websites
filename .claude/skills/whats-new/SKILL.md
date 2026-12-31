---
name: whats-new
description:
  Use with every change that people notice in an app (a feature, a new look, a
  fix they felt), before opening its pull request. Tells it on the app's page
  "News", with a picture, and keeps the roadmap true.
---

# Tell people what is new

Every app that people sign in to has a page **News** (`/whats-new`): the
news, with pictures, and beside them a short roadmap. Both come with the app, so
a note goes in **the same pull request** as what it tells of.

## 1. Does it need a note?

Yes, when someone who uses the app would notice: they can do something new, find
it elsewhere, or no longer run into a fault.

No, when only developers see it, or while it is switched off. Say in the pull
request that there is nothing to tell.

## 2. Write it

Add an entry at the top of:

- `apps/<app>/src/i18n/whats-new.ts`, for one app
- `packages/foundation/src/whats-new/everywhere.ts`, once, for all of them

```ts
{
  doneOn: "2026-12-30",
  words: {
    en: { title: "Remove an object", text: "Paint over it, and it is gone." },
    fr: { title: "…", text: "…" },
    ja: { title: "…", text: "…" },
  },
  picture: { src: removed, alt: { en: "…", fr: "…", ja: "…" } },
},
```

Write for someone who has never read our code:

- **The title says what they can do now**: "Change just one part of a photo",
  not "Masks on the canvas".
- **The text says how to get there**, in one to three short sentences, with the
  names of the buttons as they are on the screen.
- **No words of the trade.** If one can't be left out, say what it does.
- **"Ask" is for the assistant only**, and nothing says "AI". Others request,
  choose or allow.
- **No names of libraries, no numbers of pull requests, no promises.**
- Write the French and the Japanese for their readers, not word by word. French
  has a no-break space before `:`, `;`, `!` and `?`.
- A later change to the same thing replaces the note of the same day, instead of
  adding one.

## 3. Give it a picture

Show the thing itself, taken from the app by a script, so that it can be taken
again. Never draw it, and never show a real person's name, address or files.

1. Is there one in `apps/<app>/guide/images` that shows it? Import that one.
2. Otherwise add a test to `apps/<app>/tests/pictures/news.spec.ts` that opens
   the page and calls `shoot(News, page, "<name>")`. It is kept in
   `apps/<app>/whats-new/images`. For Accounts, Sorties and Transfert, the tests
   are in `apps/accounts/tests/pictures`. The pictures of `everywhere.ts` are
   taken in Fade.
3. Run `pnpm pictures` in that app, and **look at the picture**. In the cloud,
   put `CHROMIUM=/opt/pw-browsers/chromium` before it.

The page shows a picture whole under its text, 16 wide to 10 high. A narrow
strip gets too small to read: show more around it. `alt` says what is on it, in
all three languages.

Leave the picture out only when there is nothing to see, such as a message that
comes sooner.

## 4. Keep the roadmap true

The roadmap is `apps/<app>/src/i18n/roadmap.ts`, and
`packages/foundation/src/whats-new/plan-everywhere.ts` for every app.

- **It is out:** take the plan away in the pull request that adds its note.
- **Work on it begins:** move it from `next` to `now`.
- **A new plan** goes in only once Shikanime has agreed to the work itself. Ask
  before you add one: everyone can read this list.
- **No day**, and no more than about five plans for an app.

## 5. Check it

```sh
pnpm --filter @shikanime-studio/<app> test
```

A test refuses a day that doesn't exist, and words or a description that a
language misses. Then open `/whats-new` at the width of a phone and of a
computer, and read it as someone who uses the app.

## 6. When people get it

Accounts, Fade and Reiya are published from `main` by themselves. Transfert,
Sorties and Boites are published by hand, and their note waits with them. Nothing
else has to be done: the note is part of the build.
