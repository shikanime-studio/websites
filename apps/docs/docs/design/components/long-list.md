---
position: 14
---

# Long list

A list that may grow without an end, as of files, projects or versions. Only
what is in sight is drawn, with as much above and below.

```example
StudioLongList
```

## When to use it

Use it for every list that people add to. Up to 60 things it is a plain list, so
a short one costs nothing. Leave it out where the number is known, as for the
tabs of a page.

## How it works

- It scrolls with the page, or with the panel around it that scrolls.
- Its `className` sets it out, as a column or as a grid. Rows may have any
  height, and it counts the columns by itself.
- Each thing is an `li` that takes its place as attributes. A screen reader then
  says which one it is, and of how many.
- What has the focus stays, with its neighbors, so the keyboard goes on from it.
- On the way back to a page, the list is as long as before and at the same place.
- `mark` lets the search of an app point at something that is out of sight.
- The browser's own search finds only what is drawn. Give a long list a search
  of its own.
- A window about one thing stands beside the list, and not in it. What is out of
  sight can't hold one.

## Options

```props
StudioLongList
```
