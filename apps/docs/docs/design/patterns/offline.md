---
sidebar_position: 4
---

# Without a connection

Every app opens without a connection, and shows what it last read. People keep
working, and what they do is sent later.

| Situation                          | What the app does                                               |
| ---------------------------------- | --------------------------------------------------------------- |
| the connection goes                | says it once, in a toast. `StudioRoot` does it                  |
| a page that was read before        | shows the copy on the device                                    |
| a page that was never read         | says that this device has no copy yet                           |
| a change that can wait             | keeps it, shows it, and says that it waits, with `WaitingNote`  |
| a change that needs an answer      | greys its button with the reason, with `useOnlineOnly`          |

These parts are in
[`packages/foundation`](../../../../../packages/foundation/README.md), and what
keeps the pages is in `packages/offline`.
