---
position: 4
---

# Write documentation

Each page does one job for one reader. Choose the kind of page first, then write
it in the shape below. The kinds follow the docs of
[Cloudflare](https://developers.cloudflare.com/style-guide/documentation-content-strategy/content-types/)
and
[Kubernetes](https://kubernetes.io/docs/contribute/style/page-content-types/),
and the style follows that of [Google](https://developers.google.com/style).

## Choose the kind of page

| Kind            | Write it when the reader wants to          | Title                          |
| --------------- | ------------------------------------------ | ------------------------------ |
| Overview        | know what something is, and where to go    | its name: "Fade"               |
| Get started     | get a first result in a few minutes        | "Get started with Fade"        |
| Guide           | do one thing                               | starts with a verb: "Export photos" |
| Concept         | understand how or why                      | a noun: "Delivery"             |
| Reference       | look up a value or a name                  | "Fade reference"               |
| Troubleshooting | fix something that doesn't work            | "Troubleshoot Fade"            |

When a page has two jobs, split it, and link one to the other.

## Choose where it goes

| For                                                  | Write it in                                      |
| ---------------------------------------------------- | ------------------------------------------------ |
| people who use an app                                | `apps/<app>/guide`, which the app shows itself   |
| people who build it, run it, or call it from a program | `apps/docs/docs`, which is this site           |

Don't explain the same thing in both. Link from one to the other.

### The guide of an app

| Page                 | Kind            | Needed                           |
| -------------------- | --------------- | -------------------------------- |
| `index.md`           | overview        | always                           |
| `get-started.md`     | get started     | when a first result takes steps  |
| one for each task    | guide           | when there is more than one task |
| `reference.md`       | reference       | when there are values to look up |
| `troubleshooting.md` | troubleshooting | when people get stuck            |

### An app on this site

An app is a folder in `docs/products`:

| Page              | Kind                            | Needed                       |
| ----------------- | ------------------------------- | ---------------------------- |
| `index.md`        | overview, for who builds it     | always                       |
| `api.md`          | reference                       | when programs can call it    |
| `architecture.md` | concept                         | always                       |
| `develop.md`      | guide, for who changes the code | always                       |

A change to an app changes its pages, in both places, in the same pull request.

A package has its `README.md`, which is also its page in
[Libraries](../products/libraries/index.md). The reference below it comes from the
code: each export needs a comment that says what it's for.

## Shape of a page

### Overview

1. One paragraph: what it is, and who it's for
2. The address, or how to get it
3. **What you can do**: the tasks, each with a link to its guide. A table, or
   lists under what the reader wants when there are more than about ten
4. Limits, and what happens to the reader's data
5. **Learn more**

### Get started and guide

1. One or two sentences: what the reader has at the end
2. **Before you begin**: what they need, as a list. Leave it out when it's
   nothing
3. The steps, under headings that start with a verb
4. **What's next**: three links at most

### Concept

1. One paragraph that answers the title
2. A diagram, when there are parts that work together
3. The explanation. Put steps in a guide, and link to it

### Reference

Tables, complete and in a clear order. Put explanations elsewhere.

### Troubleshooting

One heading for each problem, in the words of who has it. Under it, the cause
and what to do.

## Style

- **Talk to the reader**: "you", in the present, with short sentences.

- **Number the steps**, one action in each. Say where first, then what: "In
  **Settings**, under **Drive**, press **Connect drive**."

- **Write what's on the screen** in bold, exactly as it's there. Write code,
  paths and keys as `code`.

- **Mark a step that can be skipped** with "Optional:" at its start.

- **Write titles in sentence case**, and don't skip a level.

- **Name links after the page** that they lead to, never "here".

- **Set a warning apart**, before the step that it's about:

  ```md
  > **Caution:** This changes the live database.
  ```

  Use **Note** for what's good to know, and **Caution** for what loses data or
  can't be undone.

- **Leave out what goes stale**, such as how many services there are, or which
  version runs. Name the things, or link to the file that decides. Keep a number
  only when the reader needs it to act: a limit, a minimum version, a size.

> **Caution:** The site is public. Leave out secrets, addresses inside the
> network, private details of the home, and security problems that aren't fixed.

## Add a page to a guide

1. Add a `.md` file to `apps/<app>/guide`. It begins with its place in the list
   and a title:

   ```md
   ---
   position: 3
   label: Short name
   ---

   # Title of the page
   ```

   In a long guide, `group: Work through a shoot` puts it under that heading in
   the list. Pages of a group need places that follow each other.

   Beside `export.md`, `export.fr.md` and `export.ja.md` are the same page in
   French and Japanese, with the same headings. Without them, everyone gets the
   page in English. The pages of Fade's tools have all three.

2. Link to other pages of the guide by their file, such as `./export.md`, and to
   anything else by its whole address.

3. Show each step that's hard to find in words with a picture: a part of the
   app, or a photo before and after. Keep it in `images`, as WebP under 100 KB,
   and say in its alt text what it shows. Nobody's real face, name or address is
   on it.

4. Take pictures of an app with its script, so that they can be taken again when
   the app changes: add them to `tests/pictures`, and run `pnpm pictures`.
   Fade has its own. Accounts has those of Accounts, Sorties and Transfert,
   which need a sign-in.

5. Look at it in the app, at `/guide`. The build fails on a broken link.

## How pages get their address

It is the same in the guide of an app and on this site: the place of a file is
its address, and nothing else has to be told.

| File                                      | Address                            |
| ----------------------------------------- | ---------------------------------- |
| `apps/fade/guide/index.md`                | `/guide`, in Fade                  |
| `apps/fade/guide/export.md`               | `/guide/export`, in Fade           |
| `apps/docs/docs/products/fade/develop.md` | `/products/fade/develop/`, here    |

`position` above the text puts a page in its place among the others, and `label`
gives it a shorter name in the list. The pages of a guide stand in one folder,
and `group` says what they are about. Here the folders do that.

Both show a page in [the same layout](../design/components/reading.md). Its list
of parts comes from the titles in the text.

## Add a page to this site

1. Add a `.md` file to a folder of `apps/docs/docs`. A new folder needs an
   `index.md`, which opens it.

2. Begin it with its place in the list and a title:

   ```md
   ---
   position: 3
   label: Short name
   ---

   # Title of the page

   The first paragraph is also what search engines show.
   ```

   `label` is optional. Without it, the list shows the title.

3. Link to other pages by their file, such as `../services/inference.md`, so
   that the build checks them and the links work on GitHub too.

4. Draw with a `mermaid` code block. The site draws it with beautiful-mermaid and
   GitHub with Mermaid itself, so name a box where it first appears, and write
   the words of a line as `-->|words|`. A test fails when something is missing
   from a drawing. For what it can't draw, make a component in
   `src/components/drawings`, and show it with a `drawing` block that holds its
   name. Say what it shows in its `aria-label`, and in the text too: on GitHub
   only the name is there.

5. Show a component live with an `example` block, and its options with a `props`
   block. See [Add a component](../design/contribute.md).

6. Look at it with `pnpm dev`, then run `pnpm build`, which fails on a broken
   link.

When a page moves, add its old address to `apps/docs/public/_redirects`, with
and without its last slash.

## What's next

- [Make a change](./index.md)
- [Develop Docs](../products/docs/develop.md)
