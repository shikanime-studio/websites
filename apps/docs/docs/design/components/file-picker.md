---
position: 25
---

# File picker

A button that opens the files of the device, for one file or many.

```example
StudioFilePicker
```

## When to use it

- Wherever someone adds files, also beside a place to drop them: a phone has
  nothing to drop, and a keyboard can't.
- In a menu, take `useFilePicker` instead. It gives `pick` for the item, and the
  `field` to put beside the menu.

## Options

It takes every option of Astryx's `Button`, but for what a press does. These are
its own:

```props
StudioFilePicker
```

## Good to know

- The same file can be picked twice in a row, which a plain file field ignores.
- `accept` only guides people. Check what a file holds when it is read.
