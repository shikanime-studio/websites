---
position: 21
---

# Trouble text

What is wrong, and what helps, in the same words and the same order wherever it
is told.

```example
TroubleText
```

## When to use it

- For a list of what went wrong, such as Fade's troubleshooting. Put a
  `WarningIcon` before each.
- For something that can't be used now, use [`StudioOff`](./off.md). For
  something wrong in [a tile](./tiles.md), give its panel a `trouble`. Both have
  this text inside.

## A short label

Where the text would cover or move something, show a `TroubleKey` instead: a
warning sign and three words at most, such as "Not synced". A press opens the
`TroubleText` over the page. What one press puts right can stand beside it. In a
bar without room for words, `isShort` leaves only the sign, with the words in
its bubble.

## Options

```props
TroubleText
```

```props
TroubleKey
```

## Good to know

- `help` says why in a few words, and then what helps.
- At most one action, small, and only if a press can put it right.
