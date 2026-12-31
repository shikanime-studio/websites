---
position: 5
---

# Copyparty

[Copyparty](https://github.com/9001/copyparty) is the studio's file server. It
opens the cluster's shared folders, such as the archives and the music, in a
browser, or as a drive in programs that speak FTP or SFTP.

```mermaid
flowchart LR
  B[Browser] -->|web| C[Copyparty]
  F[File manager] -->|FTPS, SFTP| C
  C --> V[(Shared folders)]
  J[Jellyfin] --> V
  S[Syncthing] --> V
```

## What you can do

- Look through folders, and play or preview files without downloading them.
- Upload large files. An upload that was cut off goes on where it stopped.
- Connect a file manager, or a device that knows nothing newer than FTP.

## At a glance

| About | In short |
| ----------- | ------------------------------------------------------------------------------ |
| Used from   | a browser, or a program for FTP, FTPS or SFTP                                  |
| Sign-in     | [Authelia](./foundation.md#sign-in), on the web                                |
| Data        | the shared folders themselves; it keeps only its settings and an index         |
| If it stops | the files stay where they are, and the other services still reach them         |
| Folder      | `copyparty`                                                                    |

## Which one to use

| To                                             | Use                                                  |
| ---------------------------------------------- | ---------------------------------------------------- |
| open or drop a file now and then               | Copyparty                                            |
| have the same folder on several devices        | [Syncthing](./syncthing.md)                          |
| look at photos by date or person               | [Immich](./immich.md)                                |
| watch or listen                                | [Jellyfin](./media.md)                               |
| send files to someone outside, with a link     | [Transfert](../products/transfert/index.md)          |

## Learn more

- [Its folder in `manifests`](https://github.com/shikanime-labs/manifests/tree/main/apps/copyparty)
