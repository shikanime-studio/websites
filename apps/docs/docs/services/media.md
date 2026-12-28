---
sidebar_position: 4
---

# Photos and media

Two groups of services keep photos, and films, series and music.

## Photos

Immich keeps photos from phones and cameras. It has four parts: the server, a
service that recognizes faces and things, a PostgreSQL database and a Valkey
queue. The photos are on a volume with backups every day.

It is not where [Fade](../products/fade/index.md) or
[Transfert](../products/transfert/index.md) keep their files. Those apps run on
Cloudflare and know nothing of the cluster.

## Films, series and music

```mermaid
flowchart TB
  P[Person] -->|asks| S[Seerr]
  S --> A[Radarr, Sonarr, Lidarr]
  A -->|search| PR[Prowlarr]
  A -->|download| Q[qBittorrent]
  Q -->|done| A
  A -->|sorted files| L[(Library)]
  B[Bazarr: subtitles] --> L
  L --> J[Jellyfin] --> W[Watching]
```

| Step     | Service                        | Does                                            |
| -------- | ------------------------------ | ----------------------------------------------- |
| ask      | Seerr                          | takes requests                                  |
| manage   | Radarr, Sonarr, Lidarr         | films, series and music; they own the library   |
| search   | Prowlarr                       | knows where to look, for all of them            |
| download | qBittorrent                    | downloads; a job clears broken ones             |
| complete | Bazarr, Metatube               | subtitles and descriptions                      |
| clean    | Maintainerr                    | removes what nobody watches                     |
| watch    | Jellyfin                       | plays the library                               |

- Downloads and the library are separate volumes. A file reaches the library
  only when its manager has renamed and sorted it.
- Jellyfin converts video on the graphics chip of the machine it runs on.
