---
position: 2
---

# Machines

Every machine but `kaltashar` is described in
[`machines`](https://github.com/shikanime-labs/machines), a Nix flake. The Linux
ones run NixOS, `telsha` runs nix-darwin. `kaltashar` gets its settings from
[`dotfiles`](https://github.com/shikanime-labs/dotfiles), with Ansible.

| Machine                         | Hardware                        | Role                                   |
| ------------------------------- | ------------------------------- | -------------------------------------- |
| `manash`, `ashira`, `nalsha`    | Beelink EQ14                    | control plane of `nishir`              |
| `kushira`, `sashina`            | Minisforum MS-S1 Max            | nodes of `nishir`, for the large model |
| `krensha`, `kirvesh`, `tulvash` | Minisforum UM880 Plus           | nodes of `nishir`, for small models    |
| `nemishi`                       | Raspberry Pi 5                  | control plane of `kishar`              |
| `fushi`, `minish`               | Raspberry Pi 4                  | control plane of `kishar`              |
| `nixtar`                        | Razer Blade 17, with NVIDIA     | Linux workstation                      |
| `telsha`                        | MacBook with an M4 (2024)       | Mac workstation                        |
| `kaltashar`                     | the last Intel MacBook          | Mac workstation                        |

- **The MS-S1 Max** has 128 GB of memory that the processor and the graphics
  chip share. That is what lets it hold a large AI model.
- **The UM880 Plus** has a smaller graphics chip, for embeddings and speech.
- **The Raspberry Pis** start from an SD card and keep their data on a disk.

## How a machine is described

```mermaid
flowchart LR
  P[profiles: what it is for] --> H[host]
  HW[hardware: what it is] --> H
  U[users: who is on it] --> H
  S[secrets, encrypted] --> H
  H -->|comin| M[the running machine]
```

A host file is short. It names a profile, a hardware module and its users, and
adds what only that machine has, such as its disks.

| Profile                | Gives                                                             |
| ---------------------- | ----------------------------------------------------------------- |
| `base`, `machine`      | what every Linux machine has                                      |
| `server`               | joins the private network without anyone at the keyboard          |
| `cluster`              | what every cluster node has: comin, RKE2, metrics and logs        |
| `leader`, `follower`   | a server of the control plane: the first one, or one that joins   |
| `agent`                | a node that only runs work                                        |
| `nishir`, `kishar`     | which cluster the node belongs to                                 |
| `workstation`, `graphical` | tools and desktop for a person                                |
| `distributed`          | builds that need another processor type go to a machine that has it |

The list of all machines and what each can do is `modules/lib/fleet.nix`. Remote
builds and the agents both read it.

## What's next

- [Add a machine](./guides/add-a-machine.md)
- [Delivery](./delivery.md): how a machine updates itself
