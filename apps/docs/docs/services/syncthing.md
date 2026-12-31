---
position: 6
---

# Syncthing

[Syncthing](https://syncthing.net) keeps folders the same on several devices. The
devices talk to each other directly, and the one on the cluster is always on, so
that a laptop finds the latest version even when the other laptop is closed.

## At a glance

| About | In short |
| ----------- | ------------------------------------------------------------------------------------- |
| Used from   | the Syncthing program on each device; the settings are on a web page                  |
| Sign-in     | the people in [lldap](./foundation.md#sign-in) for the page, and an ID for each device |
| Data        | the shared folders, the same that [Copyparty](./copyparty.md) opens                   |
| If it stops | devices that are on together still sync with each other                               |
| Folder      | `syncthing`                                                                           |

> **Caution:** Syncing isn't a backup. A file deleted on one device is deleted on
> all of them. The [volumes](../infrastructure/storage.md#volumes) have snapshots.
