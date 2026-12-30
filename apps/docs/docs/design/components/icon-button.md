---
sidebar_position: 16
---

# Icon button

A key that is only an icon. Under a mouse and with the keyboard, a bubble says
what it does.

```example
StudioIconButton
```

## When to use it

- For a key that everyone knows by its icon, or where a word has no room.
- For a key that has room for its word in a wide window only: set `isIconOnly`
  from the width.
- For any other key, use Astryx's `Button`, with a word.

## Options

It takes every option of Astryx's `Button`. `icon` and `label` are required.
These are the ones that it treats in its own way:

```props
StudioIconButton
```

## Good to know

- The linter refuses a key with only an icon that has no bubble.
- A tap does what the key does, and shows no bubble. So what someone on a phone
  has to know is in words on the page, or behind [Explain](./explain.md).
- An icon that isn't a key goes in Astryx's `Tooltip`.
- On a site without Astryx, `data-bubble="Settings"` on the key does the same.
