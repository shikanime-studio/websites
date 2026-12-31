import type { SortieRow } from "../database";
import { asc, desc, eq, inArray, or } from "drizzle-orm";
import { Clock, Effect, Option, Schema } from "effect";
import * as schema from "../../schema";
import { added, membersOf, withoutAddresses } from "../database";
import { ShareToken } from "../inputs";
import { subjectsOf } from "../subject/sortie-subjects";
import { query, sortieBy } from "./find";
import { statusAt } from "./moment";
import { parseGuests } from "./sharing";

/** A sortie as its pages have it. */

/** Once, people said themselves that one was over, also without a date. */
const saidOver = ({ status }: SortieRow) =>
  status === "completed" || status === "delivered";

const statusOf = (sortie: SortieRow, now: number) =>
  statusAt({ ...sortie, status: saidOver(sortie) ? "over" : "planning" }, now);

/** What one is, for someone who is on it. */
export const shownTo = (userId: string, sortie: SortieRow, now: number) => {
  const { guests } = withoutAddresses(sortie, userId);
  return {
    ...sortie,
    guests: parseGuests(guests),
    status: statusOf(sortie, now),
  };
};

/** Every sortie that someone is on. The one that changed last comes first. */
export const listSorties = Effect.fnUntraced(function* (userId: string) {
  const { sorties, sortieAttendees, sortieCast } = schema;
  const [cast, joined] = yield* query((db) =>
    Promise.all([
      db
        .select({ sortieId: sortieCast.sortieId })
        .from(sortieCast)
        .where(eq(sortieCast.userId, userId)),
      db
        .select({ sortieId: sortieAttendees.sortieId })
        .from(sortieAttendees)
        .where(eq(sortieAttendees.userId, userId)),
    ]),
  );
  const ids = new Set([...cast, ...joined].map(({ sortieId }) => sortieId));
  const rows = yield* query((db) =>
    db
      .select()
      .from(sorties)
      .where(
        or(
          eq(sorties.ledBy, userId),
          eq(sorties.requestedBy, userId),
          ...(ids.size > 0 ? [inArray(sorties.id, [...ids])] : []),
        ),
      )
      .orderBy(desc(sorties.updatedAt)),
  );
  const now = yield* Clock.currentTimeMillis;
  return rows.map((sortie) => shownTo(userId, sortie, now));
});

/** The photos that a sortie kept itself, once. */
const photosOf = (sortieId: string) => {
  const { sortiePhotos: photos } = schema;
  return query((db) =>
    db
      .select({
        id: photos.id,
        contentType: photos.contentType,
        size: photos.sizeBytes,
      })
      .from(photos)
      .where(eq(photos.sortieId, sortieId))
      .orderBy(asc(added(photos))),
  );
};

const readToken = Schema.decodeUnknownOption(ShareToken);

/**
 * What whoever has the link sees, with an account or without one: names, and no
 * address. Null when it opens nothing, as one that was cut off while copying.
 */
export const getShared = Effect.fnUntraced(
  function* (asked: string) {
    const token = yield* Effect.fromOption(readToken(asked));
    const sortie = yield* sortieBy(token);
    const members = yield* query((db) => membersOf(db, sortie));
    const lead = members.find(({ id }) => id === sortie.ledBy);
    const now = yield* Clock.currentTimeMillis;
    // Field by field: the row has the addresses of guests too.
    return Option.some({
      id: sortie.id,
      title: sortie.title,
      description: sortie.description,
      startsLocal: sortie.startsLocal,
      timezone: sortie.timezone,
      durationMinutes: sortie.durationMinutes,
      windowStartsOn: sortie.windowStartsOn,
      locationName: sortie.locationName,
      locationAddress: sortie.locationAddress,
      locationLat: sortie.locationLat,
      locationLng: sortie.locationLng,
      shareToken: sortie.shareToken,
      status: statusOf(sortie, now),
      organiserName: lead?.name ?? "Shikanime Studio",
      attendees: members.flatMap((member) =>
        member === lead ? [] : [member.name],
      ),
      subjects: yield* subjectsOf(sortie.id),
      photos: yield* photosOf(sortie.id),
    });
  },
  Effect.catchTag(
    ["NoSuchElementError", "SortieNotFound"],
    () => Effect.succeedNone,
  ),
  Effect.map(Option.getOrNull),
);
