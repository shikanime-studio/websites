---
position: 3
---

# Empty and failed

A list with nothing in it says so, and says what to do. One that can't be read
says that instead, and offers to try again.

```example
EmptyAndFailed
```

| Situation                        | Use                                                       |
| -------------------------------- | --------------------------------------------------------- |
| nothing is there yet             | `EmptyState`, with the way to add the first               |
| a search finds nothing           | `EmptyState`, with the way to clear it                    |
| a part of a page can't be read   | `NotLoaded`, by [`Loaded` or `Part`](./waiting.md)        |
| a list with a title of its own can't be read | `Banner` with `status="error"`, with a way to try again |
| a whole page can't be read       | `PageFailed` of `packages/foundation`, through the router        |
| the address has no page          | [`StudioNotFound`](../components/not-found.md)            |
| this browser or device can't   | [`Off`](../components/off.md), greyed and with a label  |
| something stays wrong          | [in its place](#something-stays-wrong)                    |
| an action failed                 | a toast, with `useToast`                                  |

## Something stays wrong

There is no one place for all that is wrong. Each thing is told where it
matters, for as long as it is so:

| What is wrong                        | Where it is told                                          |
| ------------------------------------ | --------------------------------------------------------- |
| a tool lacks what it needs           | at the tool, [greyed](../components/off.md) with a label  |
| something in a tile                  | in the tile, with a sign on [its title](../components/tiles.md) |
| a change that the server refused     | over every page, until someone tries again or discards it |
| the connection is gone               | once over the page, and at what is greyed                 |

## Rules

- Never say that a list is empty while it's [loading](../components/loading.md).
- Say what happened first, then what to do.
- Keep what people typed when a form fails.
