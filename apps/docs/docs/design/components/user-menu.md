---
position: 5
---

# User menu

The last thing in the header: the photo of who is signed in, or the way to sign
in. Their name is the tooltip, and the first line of the menu.

```example
StudioUserMenu tall
```

## When to use it

- In the header of every app that people sign in to. An app on TanStack Start
  takes `SessionMenu` of
  [`packages/foundation`](../../../../../packages/foundation/README.md), which
  knows who is there.

## Options

```props
StudioUserMenu
```

## Good to know

- Give `undefined` until it's known who is there. It then shows nothing, and not
  a way in that turns into a photo.
- `items` is for the app's own pages about the person.
