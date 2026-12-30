---
sidebar_position: 17
---

# Attention

The warning sign in the [header](./header.md). It is there only while something
is wrong, and opens the list of it, with what helps.

```example
StudioAttention tall
```

## When to use it

- `AppHeader` of [`packages/foundation`](../../../../../packages/foundation/README.md) brings
  it, so an app never places it. An app tells it what is wrong, with
  `useAttention` or by [greying a tool](./off.md).
- For what stays wrong until something changes: no connection, a browser that
  can't do something, a change that the server refused.

| What happened                    | Where it is said                                |
| -------------------------------- | ----------------------------------------------- |
| something is wrong, and stays so | behind the warning sign                         |
| someone else did something       | behind the bell                                 |
| what was just pressed failed     | in a toast                                      |
| what was just typed is wrong     | at the field                                    |
| a part of the page can't be read | [in its place](../patterns/empty-and-failed.md) |

## Options

```props
StudioAttention
```

## Good to know

- Each thing is in the list once, however many tools lack it.
- A line goes by itself once the thing is right again. Nobody has to close it.
- What is new in the list is read out by a screen reader.
- On a phone the app's name gives its room to the sign, and the logo stays.
