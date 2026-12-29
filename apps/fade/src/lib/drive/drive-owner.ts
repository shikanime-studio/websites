import type { Outbox, ReadError } from "@shikanime-studio/vfs";
import { Denied } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/**
 * Whose drive is connected. A drive goes by who is signed in there, which can
 * be someone else the next time, and files that wait must not go to them.
 */

const Key = "fade-drive-owner";

export const keptOwner = (): string | null => localStorage.getItem(Key);

export const keepOwner = (owner: string | null) =>
  Effect.sync(() => {
    if (owner === null) localStorage.removeItem(Key);
    else localStorage.setItem(Key, owner);
  });

/** Sends what waits only while the drive is still of `owner`. */
export const onlyFor = (
  owner: string,
  whose: Effect.Effect<string | null, ReadError>,
  { send, waiting, ...outbox }: Outbox,
): Outbox => ({
  ...outbox,
  waiting,
  send: Effect.gen(function* () {
    if ((yield* waiting).length === 0) return;
    if ((yield* whose) !== owner) return yield* new Denied();
    yield* send;
  }),
});
