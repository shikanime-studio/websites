---
sidebar_position: 2
---

# Dialogs

A dialog asks for something over the page, and gives the page back. It never
moves people to another page by itself.

```example
Dialogs tall
```

## When it closes

1. The page under it is the one that it was opened from, scrolled as it was.
2. The focus is back on the key that opened it. Astryx's `Dialog` and
   `AlertDialog` do that, as long as the key is still there.
3. What was made shows up there, first in its list, with a way to open it. If the
   page has no place for it, a toast says that it's made, and has the key to open
   it.

So people can make a second one, or stay with what they were doing. Opening is
their choice.

## When the page itself goes

A page about one thing can't stay when that thing is deleted or left. Lead to the
list that it was in, and say in a toast what is gone. Signing out is the same: it
leads to the first page of the app.

## Rules

- A link or a key inside a dialog may lead away if it says where to, such as
  "Open in Fade". Sending a form may not.
- While it works, the dialog stays open with its key loading. If it fails, it
  stays open too, says why, and keeps what was written.
- Give the dialog a verb on its key, not "OK".
- Something with many steps is a page, not a dialog. It has an address, and going
  back works.
