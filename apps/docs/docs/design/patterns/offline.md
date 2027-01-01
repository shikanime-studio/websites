---
position: 4
---

# Without a connection

Every app opens without a connection, and shows what it last read. People keep
working, and what they do is sent later.

| Situation                          | What the app does                                               |
| ---------------------------------- | --------------------------------------------------------------- |
| the connection goes                | says it once, over the page. `StudioSurface` does it            |
| a page that was read before        | shows the copy on the device                                    |
| a page that was never read         | says that this device has no copy yet                           |
| a change that can wait             | keeps it, shows it, and says that it waits, with `WaitingNote`  |
| a part that needs a connection     | greys it with a label that says why, with `Needing`             |
| a key in a row, a menu or a bar    | greys it, with the reason in its bubble, with `useOnlineOnly`   |
| a switch or a list to choose from  | the same, with `useOnlineField`                                 |

Being offline looks like a browser that can't do something: the same greyed
tools, the same label. Three rules go with it:

- **Grey only what needs the connection.** Editing, saving on the device and
  every change that can wait go on as before.
- **Nothing that was typed is lost.** In a form, grey the key that sends and
  leave the fields. `Needing` keeps what is in it when the connection goes and
  comes back.
- **One label for what belongs together**, such as all keys that send photos
  away. A phone has no bubbles, so the main key of a part always has a label.

These parts are in
[`packages/foundation`](../../../../../packages/foundation/README.md), and what
keeps the pages is in `packages/offline`.
