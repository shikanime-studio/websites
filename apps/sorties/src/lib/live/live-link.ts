import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import { LiveRpcs } from "@shikanime-studio/sorties-sdk/live";
import {
  Effect,
  Layer,
  Option,
  Schedule,
  Stream,
  SubscriptionRef,
} from "effect";
import { RpcClient, RpcSerialization } from "effect/rpc";
import { layerWebSocket } from "effect/socket/Socket";
import { RESEND_MS, SEND_MS } from "./share";

export interface LiveLink {
  /** The address of the room, `wss:` and all. */
  readonly url: string;
  /** Where this device is, once it is known. Null to only watch. */
  readonly mine: SubscriptionRef.SubscriptionRef<
    Option.Option<LivePosition>
  > | null;
  /** When this device began to share, however often it connects after that. */
  readonly since: number;
  /** Whether a position was shared before, that may still be there. */
  readonly hasStopped: boolean;
  readonly onPeople: (people: readonly LivePerson[]) => void;
  /** Whether what is shown is what the server knows. */
  readonly onState: (state: "live" | "lost") => void;
  /** Who shares is not on the sortie, or no longer. */
  readonly onRefused: () => void;
}

/** Sends the last position, at most every two seconds, and once a minute. */
const sendMine = <E>(
  mine: SubscriptionRef.SubscriptionRef<Option.Option<LivePosition>>,
  send: (position: LivePosition) => Effect.Effect<void, E>,
) =>
  Stream.merge(
    SubscriptionRef.changes(mine),
    Stream.mapEffect(Stream.tick(RESEND_MS), () => SubscriptionRef.get(mine)),
  ).pipe(
    // What waits is only ever the last one.
    Stream.buffer({ capacity: 1, strategy: "sliding" }),
    Stream.runForEach(
      Option.match({
        onNone: () => Effect.void,
        onSome: (position) =>
          Effect.andThen(send(position), Effect.sleep(SEND_MS)),
      }),
    ),
  );

/** One connection, until it is lost. */
const connected = Effect.fnUntraced(function* ({
  mine,
  since,
  hasStopped,
  onPeople,
  onState,
  onRefused,
}: LiveLink) {
  const call = yield* RpcClient.make(LiveRpcs, { flatten: true });
  const watching = Stream.runForEach(call("watchPeople", undefined), (people) =>
    Effect.sync(() => {
      onPeople(people);
      onState("live");
    }),
  );
  const sharing = mine
    ? sendMine(mine, (position) =>
        call("sharePosition", { position, since }),
      ).pipe(Effect.catchTag("NotAllowed", () => Effect.sync(onRefused)))
    : hasStopped
      ? // Who is no longer on the sortie was forgotten already.
        Effect.ignore(call("forgetMe", undefined), { log: true })
      : Effect.void;
  yield* Effect.all([watching, sharing], { concurrency: "unbounded" });
});

const again = Schedule.jittered(
  Schedule.min([Schedule.exponential(500, 1.5), Schedule.spaced(5000)]),
);

/**
 * Keeps a page connected to the room of a sortie for as long as it runs, and
 * connects again whenever that is lost. Interrupting it closes the socket,
 * which takes a shared position away.
 */
export const keepLive = (link: LiveLink) => {
  const protocol = RpcClient.layerProtocolSocket({
    pingInterval: "10 seconds",
  }).pipe(
    Layer.provide(layerWebSocket(link.url)),
    Layer.provide(RpcSerialization.layerJson),
  );
  return connected(link).pipe(
    Effect.provide(protocol),
    Effect.scoped,
    // Even a socket that closed in good order was lost: the page is still open.
    Effect.andThen(Effect.fail("lost" as const)),
    Effect.tapCause(() => Effect.sync(() => link.onState("lost"))),
    Effect.sandbox,
    Effect.retry(again),
    Effect.ignore({ log: true }),
  );
};
