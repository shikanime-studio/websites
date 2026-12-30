---
sidebar_position: 14
---

# Not found

The page of an address that has none. It says so in the language of the reader,
and leads home.

```example
StudioNotFound
```

## When to use it

- As the `notFoundComponent` of the root route.
- For something that was there and is gone, inside a page that exists, use an
  [empty state](../patterns/empty-and-failed.md).

## Options

```props
StudioNotFound
```

## Good to know

- Without options it's complete. Give `body` when your app knows better what may
  have happened.
- Put other ways on beside the one home, as buttons with `variant="secondary"`.
