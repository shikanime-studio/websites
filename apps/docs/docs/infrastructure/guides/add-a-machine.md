---
sidebar_position: 1
---

# Add a machine

A new NixOS machine is described in
[`machines`](https://github.com/shikanime-labs/machines) first, and installed
once. After that, it updates itself.

## Before you begin

- [Set up your computer](../../contributing/get-started.md), and clone
  `machines`.
- Choose what the machine is for, among the
  [profiles](../machines.md#how-a-machine-is-described).

## Describe it

1. Add a folder in `modules/nixos/hosts/`, with its configuration and the
   hardware report from `nixos-facter`. A machine like it is a good start.
2. Add it to `modules/lib/fleet.nix`.
3. Create its encrypted secrets file. See
   [Change a secret](./change-a-secret.md).
4. Open a pull request, and merge it.

## Install it

Install the machine once from this configuration. From then on, comin applies
each merge. To see that it works, merge a small change, and check that the
machine picks it up within about ten minutes.

## What's next

- [Delivery](../delivery.md)
