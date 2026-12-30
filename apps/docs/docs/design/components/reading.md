---
position: 4
---

# Reading

A page that is read, among others: all pages on the left, the text, and its
parts on the right. The guide of every app, the legal pages and this site have
it.

```example
StudioReading tall
```

## When to use it

- For pages of text that belong together. A page that stands alone has a
  `PageShell`.
- Not for settings, which have [a page of their own](./settings.md).

## Options

```props
StudioReading
```

## Good to know

- Without room for the lists, as on a phone, both open from a bar under the
  header. The bar names the page that is open.
- The list of parts takes the titles of the second and third rank. The ids are
  those that `packages/markdown` gives them.
- It has no [path](./path.md): the header and the list say where one is, and the
  list also has the pages above the open one.
- The order of the pages, and which come before and after one, are worked out by
  `@shikanime-studio/guide/order`.
