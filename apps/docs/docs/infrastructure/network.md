---
sidebar_position: 5
---

# Network

The machines, the clusters and people's own devices are on one private network,
made with [Tailscale](https://tailscale.com) and called the tailnet. The
services are on it and not on the internet.

```mermaid
flowchart LR
  P[A person's device] -->|tailnet| GW[Gateway of the app]
  subgraph nishir
    GW -->|rules, sign-in| APP[App]
  end
  I[Internet] -->|Funnel| PUB[Few public gateways]
  PUB --> APP2[Matrix, webhooks]
  I -->|Cloudflare| WEB[Web apps]
```

## From a device to a service

1. The device asks for the service's name and gets an address of the tailnet.
2. Tailscale checks that this person may reach that service.
3. The app's own gateway receives the request, with a real certificate.
4. If the app needs it, the gateway asks for a [sign-in](./identity-secrets.md).

Every app has its own gateway and its own address, so that access is given app
by app.

## Who may reach what

The rules are one file, `policy.hujson` in
[`tailnet`](https://github.com/shikanime-labs/tailnet). Machines and services
carry **tags**, and the rules speak of tags.

| Who                | May reach                                                              |
| ------------------ | ---------------------------------------------------------------------- |
| members            | the services for everyone, the internet                                |
| administrators     | all of that, the machines, the control of the clusters                 |
| machines           | each other, and the services they need, such as metrics and models     |
| the main agent     | the services it works with, and the agents on the machines             |
| pods               | the few services that were allowed to them                             |

What must stay impossible is written as tests in the same file. A pull request
runs them, and only a merge applies the rules. GitHub proves who it is to
Tailscale for each run, so no key is stored.

The full map is in the repository, in
[network-boundaries.md](https://github.com/shikanime-labs/tailnet/blob/main/docs/network-boundaries.md).

## Open to the internet

- The [web apps](../products/cloudflare.md), at Cloudflare.
- Through Tailscale Funnel, the few services that others must reach: the Matrix
  server, shared files, and the addresses that GitHub calls when something
  happens.

## Names and certificates

- **Names** are kept at Cloudflare. The web apps create their own, and
  external-dns creates those of the services. A service's name leads to an
  address that only the tailnet has.
- **Blocky** answers the questions of the devices on the tailnet, and blocks
  advertising. Each node keeps recent answers.
- **Certificates** come from cert-manager, which also renews them. Between
  services inside the cluster, a private authority signs them, and trust-manager
  gives its certificate to the apps.

## Inside the cluster

Pods have IPv4 and IPv6 addresses. An app says which other apps may talk to it
in its `netpol.yaml`.
