---
position: 11
---

# Foundation

Some services have no page that people open every day. The others need them to
sign people in, find each other, keep data and show how they are.

## Sign-in

| Service  | Does                                                              | If it stops                                |
| -------- | ----------------------------------------------------------------- | ------------------------------------------ |
| Authelia | asks who someone is, for the services and at their gateways       | nobody can sign in; open sessions may end  |
| lldap    | keeps the people and their groups                                 | Authelia, Jellyfin and Syncthing know nobody |

Both run in several copies on several machines. How they work together is in
[Identity and secrets](../infrastructure/identity-secrets.md).

## Names

**Blocky** answers when a device asks where a name leads, and refuses names that
only serve advertising. It also runs in several copies. See
[Network](../infrastructure/network.md#names-and-certificates).

## Watching

| Service                | Does                                                                    |
| ---------------------- | ----------------------------------------------------------------------- |
| VictoriaMetrics        | keeps the metrics, and checks the rules for alerts                      |
| VictoriaLogs           | keeps the logs                                                          |
| Grafana                | shows both on dashboards                                                |
| Grafana Image Renderer | makes pictures of dashboards                                            |
| blackbox               | asks the services whether they answer                                   |

See [Observability](../infrastructure/observability.md).

## Operators

An operator is a program that looks after one kind of thing in the cluster. A
service asks for a database or a certificate in a file, and the operator makes it
and keeps it working.

| For             | Operator                                | Does                                                             |
| --------------- | --------------------------------------- | ---------------------------------------------------------------- |
| delivery        | Flux                                    | applies what is in Git                                           |
| volumes         | Longhorn                                | keeps, copies and backs up [volumes](../infrastructure/storage.md) |
|                 | Local Path Provisioner                  | gives a plain folder of the machine                              |
| databases       | CloudNativePG                           | PostgreSQL, with a second copy and backups                       |
|                 | Hyperspike Valkey Operator              | Valkey, for queues and sessions                                  |
| network         | Envoy Gateway                           | receives the requests of each service                            |
|                 | Envoy AI Gateway                        | the same for [models](./inference.md)                            |
|                 | Tailscale operator                      | puts the gateways on the private network                         |
|                 | external-dns                            | writes their names at Cloudflare                                 |
| certificates    | cert-manager, trust-manager             | makes and renews them, and hands out the private authority       |
| rules           | Gatekeeper                              | gives pods safe settings, and refuses what breaks the rules      |
| room            | Vertical Pod Autoscaler                 | sets the memory and processor that each service gets             |
|                 | descheduler                             | moves pods when the machines are unevenly full                   |
| hardware        | Node Feature Discovery                  | notes what each machine can do                                   |
|                 | drivers for AMD and Intel graphics chips | give a graphics chip to a service that asks for one             |
| dashboards      | Grafana operator                        | brings dashboards and accounts from Git into Grafana             |
| other clusters  | Cluster API                             | creates and looks after a [cluster](../infrastructure/clusters.md) elsewhere |
| virtual machines | KubeVirt, CDI                          | run them beside the pods; kept ready, not in use now             |

## What's next

- [Add a service](../infrastructure/guides/add-a-service.md): how one asks for
  these things
