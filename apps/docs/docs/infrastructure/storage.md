---
sidebar_position: 7
---

# Storage and backups

This page is about the clusters. The web apps keep their data at Cloudflare: see
[Where the apps run](../products/cloudflare).

```mermaid
flowchart LR
  APP[App] --> VOL[(Longhorn volume)]
  APP --> PG[(PostgreSQL, 2 copies)]
  VOL -->|snapshots| VOL
  VOL -->|backups| B1[(Hetzner bucket)]
  PG -->|every change, daily backup| B2[(Hetzner bucket)]
  ETCD[(Cluster state)] -->|snapshots| B3[(Object storage)]
```

## Volumes

Longhorn keeps volumes on the disks of the machines. An app picks a class by
what losing the data would mean:

| Class                | For                                  | Copies | Snapshots     | Backups outside      |
| -------------------- | ------------------------------------ | ------ | ------------- | -------------------- |
| `longhorn-standard`  | settings and data that matter        | 2      | every hour    | daily and weekly     |
| `longhorn-capacity`  | large libraries                      | 1      | every 6 hours | daily and weekly     |
| `longhorn-transient` | data that is annoying to lose        | 2      | every 6 hours | daily, the last one  |
| `longhorn-ephemeral` | data that can be made again          | 1      | every 6 hours | none                 |
| `longhorn-scratch`   | data that the app copies by itself   | 1      | none          | none                 |

Downloaded AI models use `local-path`, a plain folder of the machine: the
fastest way to read them, and they can be downloaded again.

**A volume can't shrink.** Start small and grow it.

**Deleting an app keeps its volume** in all classes but `longhorn-ephemeral`. It
must then be deleted by hand, and an alert finds those that are forgotten.

## Databases

Apps that need PostgreSQL get their own database, run by CloudNativePG: two
copies on two machines. Every change is also sent to a bucket at Hetzner, so a
database can go back to any moment of the last 30 days.

Each app still had a simpler database before. Those are in the repository as
`*-postgres-legacy` until they are removed.

Going to a new major version of PostgreSQL has its own
[steps](https://github.com/shikanime-labs/manifests/blob/main/docs/pg-major-upgrade.md).

## Restoring

| What was lost             | Restore from                                     |
| ------------------------- | ------------------------------------------------ |
| a file, a bad change      | a snapshot of the volume, in Longhorn            |
| a volume                  | its last backup, in Longhorn                     |
| a database                | its bucket, into a new CloudNativePG cluster     |
| the cluster `nishir`      | a snapshot of its state, then Flux does the rest |
| a machine                 | install it again; its configuration is in Git    |
