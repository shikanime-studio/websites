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

An app of modules can have the guide of each one beside its code, as
`curve.guide.md` next to `curve.ts`. The file says which module it is of:

```md
---
module: curve
---

# Curve
```

```ts
guide({
  folder: new URL("guide/", import.meta.url),
  base: "/guide",
  modules: {
    folders: [new URL("../../packages/images/src/", import.meta.url)],
    base: "/modules",
    part: "guide",
  },
});
```

The app shows it on the page of the module, here at `/modules/curve#guide`, with
the `WrittenText` of `@shikanime-studio/foundation/guide/text`.

| Part                                | Gives                                             |
| ----------------------------------- | ------------------------------------------------- |
| `Spot`, from `@shikanime-studio/guide` | where someone is: a page, and a heading in it. `Spot.toAddress` and `Spot.fromAddress` turn it into an address and back |
| `Pages`, from `…/guide/pages`       | the pages in a language: `allIn`, `groupsIn`, `find` one by its path, and `read` its text |
| `ModuleGuides`, from `…/guide/modules` | the guide of a module in a language: `find` one by the id of its module, and `read` its text |
| `…/guide/order`                     | the order that files are read in, by their folders and `position`, and the pages before and after one. Docs uses it too |
| `guide`, from `…/guide/vite`        | the plugin for Vite                               |

`Pages` has a file of its own as only what Vite builds can load it.

An app shows it with the `GuidePage` of
`@shikanime-studio/foundation/guide/page`, at the address `/guide`.

- **Loaded one by one.** The list is in the app, and each text comes when it is
  opened. The pictures are files of the app, so its service worker keeps them.
- **Links.** One to another file is to a page of the guide, and stays in the
  app. So does an address in the app, such as `/modules/curve#guide`, which is how
  the guide of a module writes them. A whole address opens in a new tab.
- **Checked while building.** The build stops at a page without a title or a
  place in the list, a picture that is not there, and a link to a page or a
  heading that is not there. It also stops at a translation whose headings are
  not those of the English page, and at two guides of one module.
- **The pages have to be ours.** Their HTML is put in the app as it is.

## Run it

```sh
pnpm check
pnpm lint
pnpm test
```
