# @shikanime-studio/markdown

Makes pages of Markdown while a site is built: the legal pages of the studio's
site, the docs, and the guide in each app. Nothing of it reaches the browser.

```ts
import { Highlight, Markdown } from "@shikanime-studio/markdown";
import { markdown } from "@shikanime-studio/markdown/vite";

export const pages = markdown({
  read: (file, source) =>
    Markdown.render(file, source, { hast: [Highlight.plugin()] }),
});
```

| Module      | Gives                                                                |
| ----------- | -------------------------------------------------------------------- |
| `Markdown`  | `render`: the HTML of a text, its headings and its first paragraph. `frontOf` and `titleOf`: what a file says of itself |
| `Highlight` | colors for code, in both themes at once                              |
| `Script`    | `literal`: a text as code, which can't end the script that it is in |
| `markdown`, from `…/markdown/vite` | the plugin for Vite                           |

With the plugin an app imports a file: `page.md` gives what `read` made of it,
`page.md?intro` only its title and what stands above its text, for a list of
pages, `page.md?headings` only its headings, and `page.md?passages` what it says
under each of them, for a search.
`import.meta.glob` takes a whole folder.

- **Checked where it is read.** What stands above a text is not looked at here.
  The app reads it with a schema of its own.
- **Its own plugins.** `mdast` changes what is written, such as where a link
  leads, and `hast` the elements made of it. Both are plugins of
  [Sätteri](https://github.com/bruits/satteri), which reads the Markdown.
- **The pages have to be ours.** HTML in a text is left as it is.

## Run it

```sh
pnpm check
pnpm lint
pnpm test
```
