---
sidebar_position: 1
---

# Page

`StudioFrame` holds a page together, `PageShell` gives it its column, and
`StudioPageHeader` opens it with a title.

```example
StudioPage phone
```

## When to use it

- For every page of an app, except an editor that fills the window, such as
  Fade.
- `StudioKicker` is the small label over a title. The page header has one, so
  you need it alone only on a front page.

## Options

### `StudioFrame`

```props
StudioFrame
```

### `PageShell`

```props
PageShell
```

### `StudioPageHeader`

```props
StudioPageHeader
```

### `StudioKicker`

```props
StudioKicker
```

## Good to know

- Put one `StudioFrame` in the root of the app, and a `PageShell` in each page.
  The header then stays while pages change.
- The title of the page header is the `h1`.
- Give the header one main action at most.
