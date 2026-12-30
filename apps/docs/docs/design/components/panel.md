---
sidebar_position: 8
---

# Panel

One part of a page: its label, its state across from it, and what is in it.

```example
StudioPanel
```

## When to use it

- When a page has several parts that people look at one by one.
- Don't put a panel in a panel. Use [facts](./facts.md) or a heading inside.
- For a card without a label, use Astryx's `Card`.

## Options

```props
StudioPanel
```

## Good to know

- `label` also names the part for screen readers.
- `icon` takes a Lucide icon. Give one to every panel of a page, or to none. It
  only helps to find a part, so screen readers skip it.
- `aside` has room for [a status](./status.md) or one small key.
- It has less room at its edges on a phone.
