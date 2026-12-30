---
position: 31
group: Share and sync
label: Sync with a drive
---

# Sync with a drive

Sync puts the photos of a project and their edits in your drive, so that you can
continue on another device. Each project is synced on its own, while Fade is
open.

## Before you begin

- You need a [drive in Transfert](https://transfert.shikanime.studio/guide/drive), which can be
  in your own Google Drive.
- Sign in to Transfert in the same browser.

## Connect your drive

In Fade, open **Settings**, go to **Drive**, and press **Connect drive**. This
uploads nothing.

## Sync a project

1. Open the project, go to the **Library**, and press **Details**.
2. Under **Drive**, turn on **Sync this project**.

The photos go to `Fade/<project>` in the drive, with the edits of each in a file
beside it.

To continue on another computer, make a project of the same name with the same
photos there, and turn on sync. Edits go both ways, within about half a minute.

## Open a folder of the drive

On a phone, or a computer without the folder, start a project with **Choose from
drive**. Its edits are saved in the drive, beside the photos, unless another
project here already does that.

A photo is downloaded when Fade first shows it. The browser keeps about 4 GB of
them for the next visit, where it can. Without a network, the folder opens as
you last saw it, with the photos that were shown before.

## How sync handles conflicts

- **Two devices edited the same photo:** nothing is lost. One line of edits goes
  on, and the other becomes a fork in
  [**Versions**](./versions.md).
- **You delete something:** sync never deletes anything, on either side. What
  you delete in one place stays in the other.
- **Another photo in the drive has the same name:** yours is left alone, and
  Fade says so.
