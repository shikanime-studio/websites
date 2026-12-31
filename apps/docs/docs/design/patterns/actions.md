---
sidebar_position: 1
---

# Actions

A view has one main action, in orange. The others have a line around them, and
small ones are underlined.

```example
Actions
```

| Variant     | For                                           |
| ----------- | --------------------------------------------- |
| `primary`   | the one thing that most people come for       |
| `secondary` | what else can be done now                     |
| `ghost`     | a small or rare action, beside something else |

## Rules

- One `primary` in a view. If two seem equal, neither is.
- Put rare actions in Astryx's `MoreMenu`.
- When an action can't be done now, grey it and say why, with the `tooltip` of a
  button or the `disabledMessage` of a field. Don't hide it.
- When it lacks something, such as a feature of the browser, name that need with
  [`Off`](../components/off.md): it greys the action, and says why.
- When it leaves the app, for another app of the studio too, mark it with
  [`Leaving`](../components/leaving.md).
- Show the work of a button on the button: `clickAction` does that by itself.
- Ask before something that can't be undone, with `AlertDialog`. Name what is
  lost, and give the key the verb: "Delete the folder", not "OK".
- When something can be undone, do it at once, and offer to undo it.
