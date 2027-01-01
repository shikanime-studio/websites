import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";
import type { LivePolicy, RoomPolicy } from "../policy";
import {
  Clock,
  Context,
  Duration,
  Effect,
  Stream,
  SubscriptionRef,
} from "effect";

/** A position that someone shares, and the connection it came by. */
export interface Shared {
  readonly userId: string;
  readonly name: string;
  readonly position: LivePosition;
  readonly seenAt: number;
  readonly connection: string;
}

type People = readonly Shared[];
type Keeping = Pick<LivePolicy, "positionKeptFor">;

/** Who is shown at `now`: a connection that got lost does not say goodbye. */
const livePeople = (
  people: People,
  { now, positionKeptFor }: { now: number } & Keeping,
): People =>
  people.filter(
    ({ seenAt }) => seenAt > now - Duration.toMillis(positionKeptFor),
  );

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

export const makeRoom = Effect.fnUntraced(function* ({
  lookedEvery,
  ...keeping
}: Keeping & Pick<RoomPolicy, "lookedEvery">) {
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
      Stream.mapEffect(Stream.tick(lookedEvery), () =>
        SubscriptionRef.get(all),
      ),
    ).pipe(
      Stream.mapEffect((people) =>
        Effect.map(Clock.currentTimeMillis, (now) =>
          livePeople(people, { now, ...keeping }),
        ),
      ),
      Stream.changesWith(isSame),
    ),
    share: (shared) =>
      Effect.flatMap(Clock.currentTimeMillis, (seenAt) =>
        SubscriptionRef.update(all, (people) => {
          const others = livePeople(people, { now: seenAt, ...keeping }).filter(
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
