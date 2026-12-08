---
sidebar_position: 4
---

# Observability

The `nishir` cluster runs a full metrics + logs + dashboards stack in
`monitoring-system`, deployed by the manifests tree and fed by
agents on every node.

## Stack

| Component             | Role                                          |
| --------------------- | --------------------------------------------- |
| VictoriaMetrics (operator, vminsert ×2, vmagent, vmalert, vmauth) | metrics store + scraping + alert evaluation |
| VictoriaLogs (vlinsert ×2, vlselect ×2, vlstorage ×2) | log storage and LogsQL query |
| kube-state-metrics    | cluster-state metrics                         |
| Grafana + grafana-operator + grafana-image-renderer | dashboards as CRs, image rendering |
| blackbox              | SLO probes deployed in the `shikanime` ns       |

```mermaid
flowchart LR
  N[node exporters<br/>+ vmagent] --> VM[(VictoriaMetrics)]
  K[kube-state-metrics] --> VM
  BB[blackbox probes] --> VM
  APPS[app pods] --> VL[(VictoriaLogs)]
  VM --> VA[vmalert] --> AM[VMAlertmanager<br/>receivers, GitOps]
  VM --> GR[Grafana<br/>monitoring-system]
  VL --> GR
  GO[grafana-operator] -->|GrafanaDashboard CRs| GR
  DR["shikanime-labs/dashboards<br/>pinned by tag"] --> GO
```

## Dashboards as code

[`shikanime-labs/dashboards`](https://github.com/shikanime-labs/dashboards)
holds raw Grafana JSON (currently `blackbox`, `blocky`, `comin`,
`halogen-flash`, `honcho`, `inference`, `llama-cpp`, `power`,
`security`). Conventions that keep the operator happy:

- stable kebab-case `uid`. Tags include `shikanime` + topic tags.
- `graphTooltip: 1` for crosshair sync, `editable: true`
- datasource via **template variable**, never a hardcoded uid
- nest under `dashboards/<topic>/` only when a topic needs multiple
  boards

Release flow: merge PR → tag `vX.Y.Z` → bump the pinned tag in the
consuming `GrafanaDashboard` CR `spec.url` in manifests. The operator
pulls from the repo by tag — no manual imports.

## Fleet alerts

Longhorn disk warnings are the classic false friend: the alert is
**snapshot-inclusive** free space — the 58 GiB eMMC nodes trip it while
raw usage is fine. Recovery is nix gc or dropping a disk. Alert routing
is declared in manifests as vmalert rules pointing at VMAlertmanager
receivers.
