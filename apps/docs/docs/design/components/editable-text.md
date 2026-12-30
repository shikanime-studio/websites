---
sidebar_position: 19
---

# Editable text

A name that a double click changes in its place, without a window.

```example
StudioEditableText
```

## When to use it

- For the name of something that belongs to the person who sees it.
- Where one press on the text does nothing else. A text on a key keeps the key's
  press, and gets its other name from a [menu](./context-menu.md).
- For a form, or a name that has to be checked before it's saved, use Astryx's
  `TextInput`.

## Options

```props
StudioEditableText
```

The field alone is for a text that has another part of its own:

```props
StudioInlineField
```

## Good to know

- Enter or a press elsewhere keeps what was typed, and Escape doesn't.
- `onKeep` runs only when the text is another one. It may be empty: say there
  what that means.
- Nobody finds a double click by looking. Offer **Rename** in a menu too, and
  open the field with `isEditing`.
