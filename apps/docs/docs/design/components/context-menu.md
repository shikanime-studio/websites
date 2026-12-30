---
sidebar_position: 20
---

# Context menu

What a right click offers. The menu key opens it too, and so does a finger that
stays.

```example
StudioContextMenu tall
```

## When to use it

- Around a thing that people do something with, such as a card, a row or a photo.
- Around a whole list, with `aim`, when it has many things. It chooses the one
  that was pressed.
- Never as the only way. What it offers is on the page as well, in a key or
  behind Astryx's `MoreMenu`.

## Options

```props
StudioContextMenu
```

## Good to know

- An item runs once the menu is closed, so a field or a dialog that it opens
  keeps the focus.
- In a text field, the browser's own menu stays, to paste and to correct.
- Where a finger that stays drags or chooses, set `finger` to `ignored`.
