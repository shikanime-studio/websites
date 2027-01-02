# @shikanime-studio/guide

Brings the guide of an app into it: what people read to use it, written in
Markdown in the folder `guide` of the app.

```ts
import { guide } from "@shikanime-studio/guide/vite";

guide({ folder: new URL("guide/", import.meta.url), base: "/guide" });
```

A page begins with its place in the list, and a shorter name for it if it needs
one:

```md
---
position: 3
label: Export
---

# Export photos
```

A page can be there in other languages too: `export.fr.md` and `export.ja.md` are
translations of `export.md`. One that isn't there is shown in English, and says
so. The headings of a translation have the ids of the English page, so a link to
one works in every language. The build stops at a translation without its
English page.

| Part                                | Gives                                             |
| ----------------------------------- | ------------------------------------------------- |
| `Spot`, from `@shikanime-studio/guide` | where someone is: a page, and a heading in it. `Spot.toAddress` and `Spot.fromAddress` turn it into an address and back |
| `Pages`, from `…/guide/pages`       | the pages in a language: `allIn`, `groupsIn`, `find` one by its path, `read` its text, and `allSaid` what all of them say, for a search |
| `…/guide/order`                     | the order that files are read in, by their folders and `position`, and the pages before and after one. Docs uses it too |
| `guide`, from `…/guide/vite`        | the plugin for Vite                               |

`Pages` has a file of its own as only what Vite builds can load it.

An app shows it with the `GuidePage` of
`@shikanime-studio/foundation/guide/page`, at the address `/guide`.

- **Loaded one by one.** The list is in the app, and each text comes when it is
  opened. The pictures are files of the app, so its service worker keeps them.
- **Searched as text.** What the pages of a language say, cut at their titles and
  without marks, is one more file, which only the search asks for.
- **Links.** One to another file is to a page of the guide, and stays in the
  app. A whole address opens in a new tab.
- **Checked while building.** The build stops at a page without a title or a
  place in the list, a picture that is not there, and a link to a page or a
  heading that is not there. It also stops at a translation whose headings are
  not those of the English page.
- **The pages have to be ours.** Their HTML is put in the app as it is.

## Run it

```sh
pnpm check
pnpm lint
pnpm test
```
