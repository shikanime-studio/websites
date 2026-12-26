---
sidebar_position: 8
---

# Observability

Metrics, logs and alerts of all machines and clusters end up on `nishir`.

```mermaid
flowchart LR
  M[Machines] -->|metrics| VM[(VictoriaMetrics)]
  P[Pods] -->|metrics| VM
  S[shana] -->|both| VM & VL
  B[blackbox: does it answer?] --> VM
  M -->|logs| VL[(VictoriaLogs)]
  P -->|logs| VL
  VM & VL --> G[Grafana]
  VM -->|rules| A[Alerts] --> D[Discord]
```

| Part               | Does                                                             |
| ------------------ | ---------------------------------------------------------------- |
| VictoriaMetrics    | keeps the metrics and checks the alert rules                     |
| VictoriaLogs       | keeps the logs                                                   |
| Grafana            | shows both                                                       |
| blackbox           | asks every service whether it answers, and checks name resolution |

The web apps are not in it. Their logs and traces are at Cloudflare.

## Dashboards

Dashboards are JSON files in
[`dashboards`](https://github.com/shikanime-labs/dashboards): Flux, comin,
storage, power, security, name resolution, inference, memory and probes.

To change one, edit it, merge, tag a version, then raise that version in
`manifests`. A change made in Grafana itself is lost.

## Alerts

An app brings its own rules, in `components/monitoring/`. The rules for the
machines and the clusters are described in
[fleet-alerting.md](https://github.com/shikanime-labs/manifests/blob/main/docs/fleet-alerting.md),
with what to do for each.

An alert should name something that a person can act on. If it can't, it is a
line on a dashboard.

## Sizing

Apps ask for the memory and processor that they really use: the Vertical Pod
Autoscaler measures them and sets the request. Most have no limit, so that they
can use what is free. The rule is in
[resource-policy.md](https://github.com/shikanime-labs/manifests/blob/main/docs/resource-policy.md).
