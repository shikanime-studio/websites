---
name: add-page
description:
  Use to add or change a page (a route), what its address holds, or the
  words and the layout on it.
---

# Add a page

1. Create `src/routes/<path>.tsx`. A page below another goes in its folder:
   `src/routes/settings/profile.tsx`.
2. Copy the smallest page that is like yours:
   `apps/reiya/src/routes/events/$slug.tsx` shows one thing,
   `apps/reiya/src/routes/explore.tsx` has a search. Search engines can find
   both.
3. Keep the route short. What it shows is a component in `src/components`.
4. Add its words to `src/i18n/messages.ts`, in `en`, `fr` and `ja`. Give it a
   title of its own, with `pageHead`.
5. Run `pnpm build` in the app. It writes `src/routeTree.gen.ts`, which you never
   edit, and which `check` needs.
6. Add its path to `testOnPhones` in `tests/e2e/phone.spec.ts`.
7. Add a Playwright test of what a person does on it, in `tests/e2e`.

```tsx
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import * as Address from "@shikanime-studio/foundation/address";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { LinkSearch } from "../components/search/LinkSearch";
import { useWords, wordIn } from "../i18n/messages";

export const Route = createFileRoute("/search")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({ q: Address.orNothing(Address.text) }),
  ),
  component: SearchPage,
  head: () => pageHead(wordIn(currentLanguage(), "search.title"), "Links"),
});

function SearchPage() {
  const t = useWords();
  const { q } = Route.useSearch();
  return (
    <PageShell>
      <StudioPageHeader title={t("search.title")} />
      <LinkSearch query={q} />
    </PageShell>
  );
}
```

Hakurei and `www` have their pages under `src/routes/{-$language}`, one
address for each language, and no Effect in them.

A page is hidden from search engines. Only when everybody may find it, give it a
`head` with `publicPage`.

## What the address says

What someone looks at is in the address of the page. A refresh, the back button
and a link sent to someone else then show the same.

- **Path and search** — The path says which thing it is, and the search how it is
  looked at: what is open over it, a tab, a filter, a search, an order, a week.
  `new`, `open` and the like say what is done, and their value with what:
  `?new=folder`, `?rename=<id>`
- **Opened or changed** — What opens over the page adds to the history, so that
  going back closes it: `useWindowInAddress`. Another tab or filter takes the
  place of the one before: `useViewInAddress`. Both are in
  `packages/design/src/router`
- **Read once** — The route reads it with a Schema, in `validateSearch`, from
  `orNothing` and `text` of `packages/foundation/src/address.ts`. What does not
  fit, or is gone by now, is left out, and the page still opens. The usual view
  is not written
- **Ids, not names** — Servers write addresses down, and people send them on. So
  an app never writes in them the name of a person or a file, an email address,
  a message or a password. What is private and has to outlive a refresh goes in
  the state of the history entry, as in `usePeopleSearch` of Accounts
- **What is typed** — A search is in the address, with `useTypedText` of
  `packages/design` for its field, unless it looks for people
- **Not in it** — A draft, an open menu, what is loading, a choice that stays (a
  setting), and the question before something is deleted

## Nothing jumps

What is on the screen keeps its place, while a page loads and when something is
pressed. A person may be reading it, or have a finger over it.

- **Room beforehand** — What comes later has its room from the start: a picture
  its `width` and `height`, a list an outline as tall as its rows, a name in the
  header a fixed width
- **From the top** — A page hangs from the top, not in the middle of the screen,
  where its title would move with all that comes in below
- **Together** — Parts below each other that come from several answers appear at
  once. What stands under a list of unknown length waits for it
- **Below, or over** — What a press brings appears below what was pressed, as an
  error does with `intoView` of `packages/foundation`, or lies over the page. A
  bar for what is chosen has its place before anything is
- **The same twice** — A copy on the device and the answer of the server show
  alike, so nothing that is shown is made up anew for each answer

`testOnPhones` checks each page that it is given, on a phone and a computer, with
late answers. `expectSteady` of `packages/config/src/steady-page.ts` does so for
pages behind a sign-in.

## What the screen says

A page has its titles, its labels and what belongs to the person. A line that
explains it is left out, unless it is one of a few kinds.

- **Left out** — What the title, the label or a picture says already, the state
  that a switch or a chosen button shows ("Synced" under one that is on), what
  someone finds out by pressing, how to use a gesture, and how good it is
- **Kept** — What went wrong and what helps, what a switch can't show (that
  something is on its way, or stopped), what is lost or sent, who sees it,
  what it costs or downloads, why something is grey, and what a field takes
- **Unclear without it** — Change the name, the icon or the order first. What a
  tool is for goes in the guide, which its "?" (`StudioExplain`) leads to
- **Everywhere** — "Words on the screen" in the design system of the docs
  (`apps/docs/docs/design/patterns/words.md`) has examples
