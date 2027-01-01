---
position: 29
---

# Action button

A button whose action takes time. In place of its words it shows a ring while
the action goes on, then for two seconds a tick, or a "!" when it failed. It
keeps its size, so nothing around it moves.

```example
StudioActionButton
```

## When to use it

- For a button that sends, saves or computes something, and is still there
  afterwards.
- When the button goes once it is done, as in a window that closes, Astryx's
  `Button` with `isLoading` is enough: the result is in sight.

Don't use it for what happens at once and in sight, such as a panel that opens.

## Options

It takes every option of Astryx's `Button`, except `isLoading` and
`clickAction`. These are its own:

```props
StudioActionButton
```

## Good to know

- `useChange` of `packages/foundation` gives the state as `action`. `actionOf`
  and `actionOfResult` in its `task` make it of a `Task` or of the answer of an
  atom.
- Say in words why it failed, in a toast or beside the button. The "!" alone
  doesn't help anyone.
- An end shows only after the ring. A page that opens later shows none.
- Screen readers hear "Loading" and then "Done". The name of the button stays.
