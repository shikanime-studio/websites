---
sidebar_position: 3
---

# Media pipeline

The `shikanime` namespace runs a full self-hosted media stack. The
pipeline is index → acquire → organize → serve, glued by shared
storage.

## Stages

| Stage       | Services                                              |
| ----------- | ----------------------------------------------------- |
| Index       | `prowlarr`, the indexer aggregation and proxy layer   |
| Request     | `seerr` for requests; `sonarr`/`radarr`/`whisparr`/`lidarr` for TV, film, adult, and music |
| Acquire     | `qbittorrent` + `qbittorrent-cleanup` CronJob (every 2m) |
| Enrich      | `bazarr` for subtitles, `metatube` for metadata, `maintainerr` for library hygiene |
| Serve       | `jellyfin` for media; `immich` with +ml, +postgres, +valkey for photos |

## Servarr wiring

```mermaid
sequenceDiagram
  participant U as user
  participant SE as seerr
  participant SO as sonarr
  participant PR as prowlarr
  participant QB as qbittorrent
  participant JF as jellyfin
  U->>SE: request a show
  SE->>SO: forwarded request
  SO->>PR: query indexers
  PR-->>SO: release list
  SO->>QB: add torrent (watched category)
  QB-->>SO: download complete
  SO->>SO: import + rename to library PVC
  SO->>JF: library refresh scan
  JF-->>U: streamable
```

The \*arr apps own the library layout. jellyfin only reads it. Downloads
land on Longhorn PVCs (`longhorn-standard` volumeClaimTemplates on the
qbittorrent StatefulSet), exposed to the \*arr apps as per-app subPaths;
libraries sit on Longhorn PVCs too. The import step is the boundary
between the download and library layouts.

`qbittorrent-cleanup` runs as a standalone CronJob every two minutes
(`concurrencyPolicy: Forbid`): it reaps `missingFiles` torrents and
resumes recoverable errored ones. Config comes via
`QBT_URL`/`QBT_USER`/`QBT_PASSWORD`.

## Images

Media images are upstream builds, pinned by digest in manifests:
`jellyfin/jellyfin`, `lscr.io/linuxserver/*` (sonarr, radarr, lidarr,
prowlarr, bazarr), `ghcr.io/hotio/whisparr`, `ghcr.io/immich-app/*`,
`vaultwarden/server`, and `syncthing/syncthing`. Renovate bumps them
via image updates.

## Photos: immich

`immich` deploys as a set: the server, `immich-ml` for
machine-learning tagging and face detection, `immich-postgres`,
`immich-valkey` for cache. Uploads flow app → postgres metadata +
object storage on PVC. ML jobs run async through the valkey queue.
