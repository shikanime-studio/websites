import * as Copies from "@shikanime-studio/sdk/copies";
import { forgetRead, forgetWaiting, waitingHere } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/**
 * What this browser keeps of someone's folders: how they looked, copies of
 * files, and what waits to be sent. It is under their id.
 */

export const waitingOf = (owner: string) =>
  Effect.map(
    waitingHere,
    (found) => found.find(({ name }) => name === owner)?.waiting ?? [],
  );

/** For signing out: how much would be lost, and losing it. */
export const changesOf = (owner: string) => ({
  count: Effect.map(waitingOf(owner), (waiting) => waiting.length),
  forget: forgetWaiting((name) => name === owner),
});

/** The copies of the app, with those of the files. */
export const copiesWithFiles = {
  ...Copies.device,
  forgetAll: Effect.andThen(
    Copies.device.forgetAll,
    forgetRead(() => true),
  ),
};
