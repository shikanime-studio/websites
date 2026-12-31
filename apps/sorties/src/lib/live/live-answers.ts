import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import type { SortieRow } from "../database";
import type { PositionNewsKind } from "../news/news";
import type { Shared } from "./room";
import { NotAllowed } from "@shikanime-studio/sorties-sdk/contract";
import { LiveRpcs } from "@shikanime-studio/sorties-sdk/live";
import { Clock, Context, Effect, Stream } from "effect";
import { positionNews, Teller } from "../news/news";
import { momentOf } from "../sortie/moment";
import { isThere } from "./nearness";
import { LiveRoom } from "./room";

/** Someone who is on the sortie, and those to tell about them. */
export interface Seated {
  readonly user: { readonly id: string; readonly name: string };
  readonly sortie: SortieRow;
  readonly others: readonly string[];
}

/** The connection that asks, and who is behind it. */
export class LiveSeat extends Context.Service<
  LiveSeat,
  {
    readonly connection: string;
    /** Null for who only has the link. */
    readonly seated: Effect.Effect<Seated | null>;
  }
>()("@shikanime-studio/sorties/LiveSeat") {}

/** Without a date, whoever sets out is on their way. */
const isForToday = (sortie: SortieRow, now: number) =>
  sortie.startsLocal === null ||
  momentOf({ ...sortie, status: "scheduled" }, now) === "day";

/**
 * What the others hear about, for this position: that someone shares it, or
 * that they are there. Who begins where they meet is only said to be there.
 */
export function newsOfPosition(
  sortie: Pick<SortieRow, "locationLat" | "locationLng">,
  position: LivePosition,
): PositionNewsKind {
  const { locationLat: lat, locationLng: lng } = sortie;
  return lat !== null && lng !== null && isThere(position, { lat, lng })
    ? "arrived"
    : "position_shared";
}

/** How the others see someone, and how they see themselves. */
export const personFor =
  (userId: string | undefined) =>
  (shared: Shared): LivePerson => ({
    seat: shared.connection,
    name: shared.name,
    whose: shared.userId === userId ? "mine" : "theirs",
    position: shared.position,
    seenAt: shared.seenAt,
  });

/** Answers one connection. */
export const liveAnswers = LiveRpcs.toLayer(
  Effect.gen(function* () {
    const { connection, seated } = yield* LiveSeat;
    const room = yield* LiveRoom;
    const tell = yield* Teller;

    const onIt = Effect.flatMap(seated, (seat) =>
      seat ? Effect.succeed(seat) : Effect.fail(new NotAllowed()),
    );

    /**
     * Accounts leaves out what it was told before, however long ago. What was
     * said is kept here too, or it would be asked with every step they take.
     */
    const tellOthers = Effect.fnUntraced(function* (
      { user, sortie, others }: Seated,
      position: LivePosition,
    ) {
      if (!isForToday(sortie, yield* Clock.currentTimeMillis)) return;
      const kind = newsOfPosition(sortie, position);
      const isNew = yield* room.isFirst(`${kind} ${user.id}`);
      if (kind === "arrived") yield* room.isFirst(`position_shared ${user.id}`);
      if (isNew) yield* tell(others, positionNews(kind, sortie, user));
    });

    return {
      watchPeople: () =>
        Stream.unwrap(
          Effect.map(seated, (seat) =>
            Stream.map(room.people, (people) =>
              people.map(personFor(seat?.user.id)),
            ),
          ),
        ),
      sharePosition: Effect.fnUntraced(function* (position: LivePosition) {
        const seat = yield* onIt;
        const { id: userId, name } = seat.user;
        yield* room.share({ userId, name, position, connection });
        yield* tellOthers(seat, position);
      }),
      forgetMe: () => Effect.flatMap(onIt, ({ user }) => room.forget(user.id)),
    };
  }),
);
