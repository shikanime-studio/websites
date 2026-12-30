---
sidebar_position: 8
---

# Recover from an outage

At the end, the services are back in the order that people need them, and you
know what was lost. For a single file, volume or database, go to
[Restore data](./restore-data.md) instead.

> **Caution:** Restoring, resetting and restarting can destroy the last good
> copy. Look first, and keep what is damaged until its replacement works.

## Before you begin

- The keys and logins that you keep outside the cluster
- A computer with Git, and a clone of
  [`manifests`](https://github.com/shikanime-labs/manifests) and
  [`machines`](https://github.com/shikanime-labs/machines)
- [Continuity and recovery](../continuity.md), for the targets and the order

## Find out what happened

1. Write down the time, and what you noticed first.
2. List what still works: the internet, the machines, the cluster, the storage.
   Go up from the bottom, because a lower layer explains what's wrong above it.
3. Find the scenario in
   [What can go wrong](../continuity.md#what-can-go-wrong).
4. If someone may have got in, cut the network and replace the keys before you
   restore anything.

## Stop the damage

1. Stop deliveries if a change caused it: suspend Flux for the cluster, or comin
   on the machines.
2. Stop the apps whose data is damaged, so that they don't write to it.
3. Note the last good backup of what you may have to restore. If old backups are
   about to expire, pause the job that removes them.

## Bring it back

1. Take the lowest broken layer in
   [the order of recovery](../continuity.md#the-order-of-recovery).
2. Choose the way that loses the least: wait for a machine, then use a second
   copy, then a snapshot, then a backup.
3. Restore under a new name, next to the damaged one, whenever that's possible.
4. Check the layer: machines are ready, volumes are healthy, databases have
   their second copy, and the app shows data that you recognize.
5. Go up one layer, and start again until all groups are back.

## Go back to normal

1. Resume Flux and comin, and see that they change nothing unexpected.
2. See that new backups finish.
3. Open one app of each group, and sign in from a phone.
4. Tell the people who use the services what was lost, if anything.

## Write it down

Within a few days, while you still remember:

1. Write what happened, minute by minute, without looking for someone to blame.
2. Compare the time it took and what was lost with the
   [targets](../continuity.md#targets).
3. Open an issue for each thing to improve. Correct the pages and skills that
   were wrong in the same week.

Weak spots and details that would help an attacker don't belong in a public
issue. Keep those in private notes.

## What's next

- [Test a recovery](./test-a-recovery.md)
- [Restore data](./restore-data.md)
