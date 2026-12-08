---
sidebar_position: 1
---

# Tailnet

All infrastructure connectivity rides the Tailscale tailnet
`*.taila659a.ts.net`:

- Every Nix fleet host joins the tailnet via tailscaled enabled in
  the `machine` profile; the `nishir` profile only adds the Tailscale
  Serve units (host `nixtar` does not import it).
- The Kubernetes API and cluster services are reached through the
  **Tailscale Operator** in `clusters/<c>/components/tailscale/`,
  which exposes services as tailnet hosts.
- In-cluster services get vanity names under `*.i.shikanime.studio`,
  served by Envoy Gateway: `flux.i`, `forgejo.i`,
  `grafana`/`metrics.i`, `logs.i`,
  `honcho.i`, `inference.i`, `automata.i`, `a2a.automata.i`,
  `accounts.i`.
- Matrix clients on Synapse use `matrix.taila659a.ts.net` — the vanity
  hostname breaks the OIDC cookie flow, so the tailnet name is canonical
  for clients.
- Tailnet ACLs are GitOps-managed in `shikanime-labs/tailnet`; all
  tailnet exposure runs through the tailscale-operator (`ProxyClass`,
  `DNSConfig`, `ts-*` proxy pods, `loadBalancerClass: tailscale`).

## Network schema

```mermaid
flowchart TB
  subgraph tsnet["tailnet taila659a.ts.net"]
    HOSTS[nishir nodes + workstations]
    TSOP[Tailscale Operator<br/>cluster component]
    subgraph vanity["*.i.shikanime.studio (Envoy Gateway)"]
      FLUX[flux.i]
      FORGE[forgejo.i]
      MET[metrics.i / grafana]
      LOGS[logs.i]
      HON[honcho.i]
      INF[inference.i]
      AUT[automata.i]
      A2A[a2a.automata.i]
      ACC[accounts.i]
    end
    MX[matrix.taila659a.ts.net<br/>Synapse — OIDC cookie constraint]
  end
  HOSTS --- TSOP
  TSOP --> vanity
  PEER[peer agents :9900/:8642 via Tailscale Serve TLS] --- HOSTS
```

Ports 9900 and 8642 between tailnet peers are served by Tailscale Serve
with TLS (`tailscale serve --yes --bg --https=9900 http://127.0.0.1:9900`,
same for 8642); plain HTTP is loopback-only. TLS
terminates at `a2a.<app>.i.shikanime.studio` for the agent plane.

## ACL model

`shikanime-labs/tailnet` holds the ACL as code. Two rules worth knowing:

- machine → workstation links are **denied**. The automata hub relays
  agent traffic instead.
- Inbound to `tag:workstation` is limited to members on 25565,
  inference on 1234, and automata on 22; there is no
  workstation-to-workstation grant.

DNS: `*.i.shikanime.studio` records are public Cloudflare records
maintained by in-cluster external-dns (sources include
`gateway-httproute`); the tailscale `DNSConfig` only wires the operator
MagicDNS nameserver. When tailnet or i-domain DNS fails inside pods,
check the `tailscale` component first.
