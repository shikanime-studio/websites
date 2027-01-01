---
position: 19
---

# Editable text

A name that a double click changes in its place, without a window. Dots under it
say that it can be changed. Every text that people can change in its place has
them, and no other text does.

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

The sign alone is for a text with a field of its own, such as one on a key:

```props
StudioEditableMark
```

The field alone is for a text that has another part of its own:

```props
StudioInlineField
```

## Good to know

- Enter or a press elsewhere keeps what was typed, and Escape doesn't.
- `onKeep` runs only when the text is another one. It may be empty: say there
  what that means.
- With `lines`, the field takes several. Shift and Enter start another one.
- A date has a field of its own: `type="datetime-local"`.
- The dots show without a mouse too, as a phone has nothing to hover with. There,
  two taps are a double click.
- A screen reader doesn't tell of the dots. Offer **Rename** in a menu too, and
  open the field with `isEditing`.
