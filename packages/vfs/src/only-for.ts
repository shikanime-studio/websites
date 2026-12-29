import type { ReadError } from "./errors";
import type { Outbox } from "./outbox";
import { Effect } from "effect";
import { Denied } from "./errors";

/**
 * Sends what waits only while the far place is still of `owner`. A drive goes by
 * who is signed in there, which can be someone else the next time, and files
 * that wait must not go to them.
 */
export const onlyFor = <A extends Outbox>(
  owner: string,
  whose: Effect.Effect<string | null, ReadError>,
  outbox: A,
): A => ({
  ...outbox,
  send: Effect.gen(function* () {
    if ((yield* outbox.waiting).length === 0) return;
    if ((yield* whose) !== owner) return yield* new Denied();
    yield* outbox.send;
  }),
});
