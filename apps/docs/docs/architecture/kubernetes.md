---
sidebar_position: 4
---

# Kubernetes

[`shikanime-labs/manifests`](https://github.com/shikanime-labs/manifests)
holds all cluster state as Kustomize trees, applied by Flux.

## Clusters

`nishir` is the main cluster. It runs RKE2 on the Nix fleet under overlay
`tailnet`, with components autoscaler, cdi, cert-manager, cluster-api,
cnpg, descheduler, envoy-gateway, envoy-ai-gateway, flux-operator,
gatekeeper, longhorn, local-path-provisioner, victoria-metrics,
victoria-logs, grafana-operator, kubevirt, node-feature-discovery,
tailscale, trust-manager, and external-dns.

`shana` is the second cluster, on Hetzner under the same `tailnet`
overlay. Cluster API stands it up (RKE2 control plane, Hetzner machine
templates), and it runs 10 components: autoscaler, cert-manager,
envoy-gateway, gatekeeper, grafana-operator, local-path-provisioner,
tailscale, trust-manager, victoria-logs, and victoria-metrics. It runs
no app overlays and no external-dns; its telemetry remote-writes to
nishir's ingest endpoints.

Controllers/operators are `HelmRelease` resources under
`infrastructure/<component>/base/hr.yaml`, reconciled by the
`infrastructure-*` Flux Kustomizations. KubeVirt is the one
exception to the HelmRelease pattern: the operator installs from a
version-pinned manifest under `infrastructure/kubevirt/`, and the
`KubeVirt` CR from `configs/kubevirt/`, because KubeVirt ships no
official Helm chart.

## Repo layout

- `apps/<app>/base/` — resources common everywhere
- `apps/<app>/components/` — optional Kustomize components such as
  `tls/`, `ftp/`, and `zeroconf/`
- `apps/<app>/overlays/<cluster>/` — cluster patches
- `apps/<app>/overlays/<cluster>-tailnet/` — tailnet flavor
- `clusters/<cluster>/base/` — namespaces, shared PVCs, policies
- `clusters/<cluster>/components/` — cluster-wide components
- `clusters/<cluster>/overlays/<overlay>/` — the build entrypoints

## Kustomize composition schema

```mermaid
flowchart LR
  subgraph clusterOverlay["clusters/nishir/overlays/tailnet (entrypoint)"]
    K[kustomization.yaml]
  end
  CB[clusters/nishir/base<br/>namespaces, PVCs, policies]
  CC1[components/cert-manager + trust-manager]
  CC2[components/longhorn]
  CC3[components/victoria-metrics]
  CC4[components/tailscale]
  CC5[components/kubevirt]
  AB[apps/jellyfin/base<br/>Deployment + HTTPRoute]
  AO[apps/jellyfin/overlays/nishir-tailnet<br/>Gateway patch + PVC + secrets]
  K --> CB & CC1 & CC2 & CC3 & CC4 & CC5
  K --> AO
  AO --> AB
  K -->|Flux Kustomization applies| CLUSTER[(nishir)]
```

## App plug-in pattern

Most apps follow the same shape:

1. **Workload** — `Deployment`/`StatefulSet` in `apps/<app>/base/`
2. **Network** — per-app Envoy Gateway (`GatewayClass` + `EnvoyProxy` +
   `Gateway`) in the tailnet overlay; `HTTPRoute` in base whose
   `parentRefs` the overlay patches
3. **Storage** — PVC in the overlay bound to a Longhorn `PV`
4. **Secrets** — `*.enc.*` files fed through `secretGenerator`; decrypted
   outputs derive by stripping `.enc.`

```mermaid
flowchart LR
  subgraph base["apps/&lt;app&gt;/base"]
    W[Deployment / StatefulSet]
    R[HTTPRoute parentRefs]
  end
  subgraph overlay["overlays/nishir-tailnet"]
    G[GatewayClass + EnvoyProxy + Gateway]
    P[PVC → Longhorn PV]
    S[secretGenerator *.enc.*]
  end
  W --> P
  R -->|patched parentRefs| G
  S --> W
  G -->|exposes| TS[tailnet host]
```

## Platform add-ons

| Add-on             | Where                                          |
| ------------------ | ---------------------------------------------- |
| TLS / trust        | `clusters/<c>/components/cert-manager/` + `clusters/<c>/components/trust-manager/` (trust-manager `Bundle`) |
| Tailnet ingress    | `clusters/<c>/components/tailscale/` (Tailscale Operator) |
| Storage            | `clusters/<c>/components/longhorn/` (Longhorn settings, storage class, recurring jobs) |
| Observability      | `clusters/<c>/components/victoria-metrics/` (VictoriaMetrics + Grafana) + `victoria-logs` |
| Vertical autoscale | per-app `vpa.yaml` (VPA controller)            |
| Virtualization     | `infrastructure/kubevirt/` (operator) + `configs/kubevirt/` (CR) |
| Policy             | `components/gatekeeper` (OPA)                  |
| Autoscaling        | `components/autoscaler`, `components/descheduler` |
| DNS                | `components/external-dns`                      |
| GitOps             | `components/flux-operator`                     |
| Inference gateway  | `components/envoy-ai-gateway`                  |
| Provisioning       | `components/cluster-api`                       |

## Reconciliation loop

```mermaid
sequenceDiagram
  participant G as git (manifests main)
  participant F as Flux operator
  participant K as nishir cluster
  G->>F: watch branch/rev
  F->>G: fetch source (GitRepository flux-system)
  F->>F: kustomize build overlay
  F->>K: apply / heal drift
  K-->>F: status conditions
  Note over F,K: suspend/resume via Kustomization patch<br/>+ requestedAt annotation
```

## Notes

VMs need `/dev/kvm` on the node with Intel VT-x or AMD-V support.
Scheduling keys off the `kubevirt.io/schedulable=true` label
published via node-feature-discovery.

Longhorn PVCs cannot shrink while bound, so size them minimally and
grow. Resizing requires delete pod+pvc+pv for volume-claim template
flips.

Config overlays each own their Flux `Kustomization`, and skaffold
render excludes cert material.
