import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import type { SortieRow } from "../database";
import type { PositionNewsKind } from "../news/news";
import type { Nearness } from "./nearness";
import type { Shared } from "./room";
import { NotAllowed } from "@shikanime-studio/sorties-sdk/contract";
import { LiveRpcs } from "@shikanime-studio/sorties-sdk/live";
import { Context, Effect, Stream } from "effect";
import { positionNews, Teller } from "../news/news";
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

/**
 * What the others hear about, for this position: that someone shares it, or
 * that they are there. Who begins where they meet is only said to be there.
 */
export function newsOfPosition(
  sortie: Pick<SortieRow, "locationLat" | "locationLng">,
  position: LivePosition,
  nearness: Nearness,
): PositionNewsKind {
  const { locationLat: lat, locationLng: lng } = sortie;
  return lat !== null &&
    lng !== null &&
    isThere(position, { lat, lng }, nearness)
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
export const liveAnswers = (nearness: Nearness) =>
  LiveRpcs.toLayer(
    Effect.gen(function* () {
      const { connection, seated } = yield* LiveSeat;
      const room = yield* LiveRoom;
      const tell = yield* Teller;

      const onIt = Effect.flatMap(seated, (seat) =>
        seat ? Effect.succeed(seat) : Effect.fail(new NotAllowed()),
      );

      /**
       * Each time that someone begins to share, and once they are there. Accounts
       * leaves out what it was told before, as when a connection was lost. What
       * was said is kept here too, or it would be asked with every step they take.
       */
      const tellOthers = Effect.fnUntraced(function* (
        { user, sortie, others }: Seated,
        position: LivePosition,
        since: number,
      ) {
        const news = (kind: PositionNewsKind) =>
          positionNews(kind, sortie, { ...user, since });
        const kind = newsOfPosition(sortie, position, nearness);
        const told = news(kind);
        const isNew = yield* room.isFirst(told.key);
        if (kind === "arrived")
          yield* room.isFirst(news("position_shared").key);
        if (isNew) yield* tell(others, told);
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
        sharePosition: Effect.fnUntraced(function* ({ position, since }) {
          const seat = yield* onIt;
          const { id: userId, name } = seat.user;
          yield* room.share({ userId, name, position, connection });
          yield* tellOthers(seat, position, since);
        }),
        forgetMe: () =>
          Effect.flatMap(onIt, ({ user }) => room.forget(user.id)),
      };
    }),
  );
