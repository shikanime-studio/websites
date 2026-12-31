---
position: 10
label: Films and music
---

# Films, series and music

One service plays the library, and the others fill it and keep it in order.
People need only two of them: Jellyfin to watch, and Seerr to ask for something.
Photos are in [Immich](./immich.md).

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

| Step     | Service                | Does                                                              |
| -------- | ---------------------- | ----------------------------------------------------------------- |
| ask      | Seerr                  | takes requests                                                    |
| manage   | Radarr, Sonarr, Lidarr | films, series and music; they own the library                     |
| choose   | Profilarr              | tells Radarr and Sonarr which quality to prefer                   |
| search   | Prowlarr               | knows where to look, for all of them                              |
| download | qBittorrent            | downloads; a job clears broken ones                               |
| complete | Bazarr, Metatube       | subtitles and descriptions                                        |
| clean    | Maintainerr            | removes what nobody watches                                       |
| watch    | Jellyfin               | plays the library, in a browser, on a phone or on a television    |

## At a glance

| About | In short |
| ----------- | -------------------------------------------------------------------------------------------- |
| Used from   | the Jellyfin apps, or a browser                                                              |
| Sign-in     | the people in [lldap](./foundation.md#sign-in) for Jellyfin and Seerr, Authelia for most of the others       |
| Data        | the library on large [volumes](../infrastructure/storage.md#volumes); settings on small ones, and databases for most |
| If it stops | without Jellyfin nobody can watch; without the others, nothing new arrives                   |
| Folders     | `jellyfin`, `seerr`, `servarr`, `prowlarr`, `qbittorrent`, and one for each of the others    |

## Good to know

- A file reaches the library only when its manager has renamed and sorted it.
  Downloads are in a folder of the same volume, so it doesn't have to be copied.
- Jellyfin converts video on the graphics chip of the machine it runs on.
