---
sidebar_position: 9
---

# Test a recovery

At the end, you know that a copy can be restored, how long it takes, and what
the plan forgot. Three kinds of exercise exist. Start with the first, and go on
only when it went well.

| Kind         | What you do                                             | Risk                 | How often          |
| ------------ | ------------------------------------------------------- | -------------------- | ------------------ |
| Talk through | tell the steps aloud, with only what would be left      | none                 | once a year        |
| Restore      | restore one real copy beside the live one, and compare  | small                | every three months |
| Switch over  | turn off a machine, or rebuild a cluster                | a service stops      | when you change it |

## Before you begin

- Choose one scenario of
  [Continuity and recovery](../continuity.md#what-can-go-wrong), and one service
- See that no volume is being rebuilt, and that no backup is running
- For a switch over: a time when nobody needs the service, and the way back,
  written down

## Prepare

1. Write what would count as a success: which data, how recent, in how long.
2. Choose what stops the exercise, such as a second volume in trouble or an hour
   without progress.
3. Make a place for the restored copy with a new name, on storage with enough
   room.

> **Caution:** A restored copy must not act as the real one. Keep it from
> writing to the live backups, from joining the live cluster, and from sending
> messages. An app with its own sign-in elsewhere, such as a message bridge,
> isn't started at all.

## Do it

1. Note the time.
2. Follow the pages and the skills as they are written. Where you have to do
   something else, note it: that's a mistake in the page.
3. Compare the copy with the live data: count rows or files, and open a few.
4. Note the time again, and how old the newest data was.
5. Remove the copy, and only the copy.

## Learn from it

1. Compare the two numbers with the
   [targets](../continuity.md#targets).
2. Correct the pages and the skills that you had to leave.
3. Open an issue for each thing to improve, and choose the date and the service
   of the next exercise.

## What's next

- [Recover from an outage](./recover-from-an-outage.md)
- [Restore data](./restore-data.md)
