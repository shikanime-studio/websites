---
position: 4
---

# Immich

[Immich](https://immich.app) keeps the photos and videos that people take with
phones and cameras. The app on the phone sends them by itself, and people find
them again by date, place, face or what is in the picture.

```mermaid
flowchart LR
  P[Phone, browser] --> S[Immich server]
  S --> V[(Photos)]
  S --> DB[(PostgreSQL)]
  S --> Q[(Valkey: queue)]
  S -->|what is in it?| ML[Machine learning]
```

| Part             | Does                                                                      |
| ---------------- | ------------------------------------------------------------------------- |
| server           | receives and shows the photos, and converts videos on a graphics chip     |
| machine learning | recognizes faces and things, on a graphics chip of another kind           |
| PostgreSQL       | albums, people, dates and places, and what search needs                   |
| Valkey           | the list of work to do, such as making previews                           |

## At a glance

| About | In short |
| ------------ | ---------------------------------------------------------------------------------------- |
| Used from    | a browser, and the Immich app on a phone                                                 |
| Sign-in      | [Authelia](./foundation.md#sign-in)                                                      |
| Data         | photos on a volume of the class for [large libraries](../infrastructure/storage.md#volumes), and a database |
| If it stops  | phones keep their photos, and send them once it's back                                   |
| Folders      | `immich`, `immich-ml`, `immich-postgres`, `immich-valkey`                                |

## Good to know

- **The files and the database belong together.** The files are on the volume and
  the albums are in the database, so [restore both](../infrastructure/guides/restore-data.md)
  to the same moment.
- **Search comes back slowly after a restart.** Machine learning downloads its
  models again when its pod starts. Photos can be seen in the meantime.
- **It isn't where the apps keep files.** [Fade](../products/fade/index.md) and
  [Transfert](../products/transfert/index.md) run on Cloudflare and know nothing
  of the cluster.

## Learn more

- [Immich on GitHub](https://github.com/immich-app/immich)
- [Its folder in `manifests`](https://github.com/shikanime-labs/manifests/tree/main/apps/immich)
