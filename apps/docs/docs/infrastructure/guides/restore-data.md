---
sidebar_position: 7
---

# Restore data

Where to restore from depends on what was lost. How long each kind of copy is
kept is in [Storage and backups](../storage.md).

| What was lost             | Restore from                                     |
| ------------------------- | ------------------------------------------------ |
| a file, a bad change      | a snapshot of the volume, in Longhorn            |
| a volume                  | its last backup, in Longhorn                     |
| a database                | its bucket, into a new CloudNativePG cluster     |
| the cluster `nishir`      | a snapshot of its state, then Flux does the rest |
| a machine                 | install it again; its configuration is in Git    |

> **Caution:** Restoring replaces what's there now. Stop the app first, and keep
> the damaged volume or database until the restored one works.

## What's next

- [Recover from an outage](./recover-from-an-outage.md), when more than one
  thing is gone
- [Test a recovery](./test-a-recovery.md)
