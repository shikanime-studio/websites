import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";
import { Clock, Context, Effect, Stream, SubscriptionRef } from "effect";
import { LIVE_MS } from "./share";

/** A position that someone shares, and the connection it came by. */
export interface Shared {
  readonly userId: string;
  readonly name: string;
  readonly position: LivePosition;
  readonly seenAt: number;
  readonly connection: string;
}

type People = readonly Shared[];

/** Who is shown at `now`: a connection that got lost does not say goodbye. */
export const livePeople = (people: People, now: number): People =>
  people.filter(({ seenAt }) => seenAt > now - LIVE_MS);

const isSame = (before: People, after: People): boolean =>
  before.length === after.length &&
  before.every((person, index) => person === after[index]);

/**
 * Where the people of one sortie are. It is only ever in memory: nothing here
 * is written down, and all of it is gone once nobody looks.
 */
export class LiveRoom extends Context.Service<
  LiveRoom,
  {
    /** Now, and each time that something changes. */
    readonly people: Stream.Stream<People>;
    readonly share: (shared: Omit<Shared, "seenAt">) => Effect.Effect<void>;
    /** Takes away what came by a connection. */
    readonly leave: (connection: string) => Effect.Effect<void>;
    /** Takes away the position of someone, whichever way it came. */
    readonly forget: (userId: string) => Effect.Effect<void>;
    /** Whether this is asked for the first time about `what`. */
    readonly isFirst: (what: string) => Effect.Effect<boolean>;
  }
>()("@shikanime-studio/sorties/LiveRoom") {}

export const makeRoom = Effect.gen(function* () {
  const all = yield* SubscriptionRef.make<People>([]);
  const said = new Set<string>();

  const keep = (isKept: (shared: Shared) => boolean) =>
    SubscriptionRef.update(all, (people) =>
      people.every(isKept) ? people : people.filter(isKept),
    );

  return LiveRoom.of({
    people: Stream.merge(
      SubscriptionRef.changes(all),
      // Someone who is no longer heard of changes nothing here by themselves.
      Stream.mapEffect(Stream.tick("10 seconds"), () =>
        SubscriptionRef.get(all),
      ),
    ).pipe(
      Stream.mapEffect((people) =>
        Effect.map(Clock.currentTimeMillis, (now) => livePeople(people, now)),
      ),
      Stream.changesWith(isSame),
    ),
    share: (shared) =>
      Effect.flatMap(Clock.currentTimeMillis, (seenAt) =>
        SubscriptionRef.update(all, (people) => {
          const others = livePeople(people, seenAt).filter(
            ({ userId }) => userId !== shared.userId,
          );
          return [...others, { ...shared, seenAt }];
        }),
      ),
    leave: (connection) => keep((shared) => shared.connection !== connection),
    forget: (userId) => keep((shared) => shared.userId !== userId),
    isFirst: (what) =>
      Effect.sync(() => {
        const isNew = !said.has(what);
        said.add(what);
        return isNew;
      }),
  });
});
