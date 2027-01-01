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
| something stays wrong          | [the warning sign](../components/attention.md)          |
| an action failed                 | a toast, with `useToast`                                  |

## Rules

- Never say that a list is empty while it's [loading](../components/loading.md).
- Say what happened first, then what to do.
- Keep what people typed when a form fails.
