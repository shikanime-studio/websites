---
sidebar_position: 4
---

# History

The clusters look the way they do because of what failed before. Each step below
removed one kind of problem.

```mermaid
timeline
  2022 : Kubernetes on a Raspberry Pi
  2024 : Machines in Nix, replicated storage
  2025 : More services, first local AI model
  2026 : Gateways, AI gateway, more clusters
```

## 2022: one Raspberry Pi

Nishir began as k3s on a Raspberry Pi, with files applied by hand. What was in
Git and what was running soon differed. That is where the first rule comes from:
**Git is the only way in.**

## 2024: machines in Nix

- Every machine became a NixOS configuration, and RKE2 replaced k3s. A machine
  that drifts puts itself back.
- Longhorn replaced disks tied to one machine. Volumes are now copied and can be
  restored. The lesson that stayed: a volume can grow but not shrink, so start
  small.

## 2025: more services

Media, sign-in, the forge and messages moved in. One machine served an AI model
with Ollama, without sign-in or a fallback.

## 2026: gateways and inference

- **One gateway per app.** Each app has its own Envoy gateway and its own
  address on the private network. A bad change breaks one app, not all.
- **One AI gateway.** Before, every client had its own keys for each AI
  provider. Now they ask one gateway, which picks a local model or a provider.
- **Local models, three times.** Two machines first shared one model over the
  network, which was slow. An engine on a single machine replaced that, then
  Gufo replaced it, with one copy of the model on each machine.
- **More clusters.** `shana` is made by `nishir` at Hetzner. The Raspberry Pis
  left `nishir` for a cluster of their own, `kishar`.
- **The agent hub left its virtual machine.** It is now an ordinary app of the
  cluster.
- **Databases with an operator.** CloudNativePG runs PostgreSQL in two copies
  and saves every change outside the home.
