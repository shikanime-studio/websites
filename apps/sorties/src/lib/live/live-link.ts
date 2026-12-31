import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import type { LivePolicy } from "../policy";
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
import { Link } from "./watching";

type Sending = Pick<LivePolicy, "resentEvery" | "sentEvery">;
type Connecting = Pick<
  LivePolicy,
  "connectsAfter" | "connectsWithin" | "pingEvery"
>;

export interface LiveLink extends Connecting, Sending {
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
  readonly onState: (link: Link) => void;
  /** Who shares is not on the sortie, or no longer. */
  readonly onRefused: () => void;
}

/** Sends the last position as someone moves, and again while they do not. */
const sendMine = <E>(
  mine: SubscriptionRef.SubscriptionRef<Option.Option<LivePosition>>,
  send: (position: LivePosition) => Effect.Effect<void, E>,
  { resentEvery, sentEvery }: Sending,
) =>
  Stream.merge(
    SubscriptionRef.changes(mine),
    Stream.mapEffect(Stream.tick(resentEvery), () => SubscriptionRef.get(mine)),
  ).pipe(
    // What waits is only ever the last one.
    Stream.buffer({ capacity: 1, strategy: "sliding" }),
    Stream.runForEach(
      Option.match({
        onNone: () => Effect.void,
        onSome: (position) =>
          Effect.andThen(send(position), Effect.sleep(sentEvery)),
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
  ...sending
}: LiveLink) {
  const call = yield* RpcClient.make(LiveRpcs, { flatten: true });
  const watching = Stream.runForEach(call("watchPeople", undefined), (people) =>
    Effect.sync(() => {
      onPeople(people);
      onState(Link.Live());
    }),
  );
  const sharing = mine
    ? sendMine(
        mine,
        (position) => call("sharePosition", { position, since }),
        sending,
      ).pipe(Effect.catchTag("NotAllowed", () => Effect.sync(onRefused)))
    : hasStopped
      ? // Who is no longer on the sortie was forgotten already.
        Effect.ignore(call("forgetMe", undefined), { log: true })
      : Effect.void;
  yield* Effect.all([watching, sharing], { concurrency: "unbounded" });
});

const again = ({ connectsAfter, connectsWithin }: Connecting) =>
  Schedule.jittered(
    Schedule.min([
      Schedule.exponential(connectsAfter, 1.5),
      Schedule.spaced(connectsWithin),
    ]),
  );

/**
 * Keeps a page connected to the room of a sortie for as long as it runs, and
 * connects again whenever that is lost. Interrupting it closes the socket,
 * which takes a shared position away.
 */
export const keepLive = (link: LiveLink) => {
  const protocol = RpcClient.layerProtocolSocket({
    pingInterval: link.pingEvery,
  }).pipe(
    Layer.provide(layerWebSocket(link.url)),
    Layer.provide(RpcSerialization.layerJson),
  );
  return connected(link).pipe(
    Effect.provide(protocol),
    Effect.scoped,
    // Even a socket that closed in good order was lost: the page is still open.
    Effect.andThen(Effect.fail("lost" as const)),
    Effect.tapCause(() => Effect.sync(() => link.onState(Link.Lost()))),
    Effect.sandbox,
    Effect.retry(again(link)),
    Effect.ignore({ log: true }),
  );
};
