import type { BusyInterval } from "./google";
import type {
  BusyView,
  ParticipantView,
  SortieSummary,
  SortieView,
} from "./types";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../schema";
import { SITE, SYNC_TTL_MS } from "./config";
import { createD1Database } from "./db";
import { demoBusyFor } from "./demo";
import {
  EventCreationFailed,
  SortieNotFound,
} from "./errors";
import {
  fetchFreeBusy,
  googleAccessToken,
  insertSortieEvent,
} from "./google";
import { createShareToken, dateRange, zonedHour } from "./sortie";


export interface CreateInput {
  title: string;
  note: string;
  placeName: string;
  placeQuery: string;
  placeLat: number | null;
  placeLng: number | null;
  timezone: string;
  horizonStart: string;
  horizonDays: number;
  durationMinutes: number;
  invitees: Array<{ name: string; email: string }>;
}

export async function createSortie(
  user: { id: string; name: string; email: string },
  input: CreateInput,
): Promise<{ id: number; shareToken: string }> {
  const db = createD1Database();
  const now = new Date();
  const shareToken = createShareToken();

  const [row] = await db
    .insert(schema.sorties)
    .values({
      title: input.title,
      note: input.note,
      organizerId: user.id,
      status: "planning",
      placeName: input.placeName,
      placeQuery: input.placeQuery,
      placeLat: input.placeLat,
      placeLng: input.placeLng,
      timezone: input.timezone,
      horizonStart: input.horizonStart,
      horizonDays: input.horizonDays,
      durationMinutes: input.durationMinutes,
      shareToken,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: schema.sorties.id, shareToken: schema.sorties.shareToken });

  if (!row) {
    throw new Error("The sortie was not created.");
  }

  await db.insert(schema.sortieParticipants).values({
    sortieId: row.id,
    userId: user.id,
    role: "organizer",
    displayName: user.name,
    email: user.email,
    createdAt: now,
  });

  if (input.invitees.length > 0) {
    await db.insert(schema.sortieParticipants).values(
      input.invitees.map((invitee) => ({
        sortieId: row.id,
        userId: null,
        role: "guest" as const,
        displayName: invitee.name,
        email: invitee.email,
        createdAt: now,
      })),
    );
  }

  return row;
}

export async function listSorties(userId: string): Promise<SortieSummary[]> {
  const db = createD1Database();
  const memberships = await db
    .select({ sortieId: schema.sortieParticipants.sortieId })
    .from(schema.sortieParticipants)
    .where(eq(schema.sortieParticipants.userId, userId));
  const ids = memberships.map((row) => row.sortieId);
  if (ids.length === 0) {
    return [];
  }
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(inArray(schema.sorties.id, ids))
    .orderBy(desc(schema.sorties.createdAt));
  const participants = await db
    .select()
    .from(schema.sortieParticipants)
    .where(inArray(schema.sortieParticipants.sortieId, ids));

  return rows.map((row) => {
    const mine = participants.filter((entry) => entry.sortieId === row.id);
    return {
      id: row.id,
      title: row.title,
      placeName: row.placeName,
      shareToken: row.shareToken,
      status: row.status,
      participantCount: mine.length,
      joinedCount: mine.filter((entry) => entry.userId !== null).length,
      proposedStart: row.proposedStart,
      timezone: row.timezone,
      syncedCount: mine.filter((entry) => entry.syncedAt !== null).length,
      createdAt: row.createdAt.getTime(),
    };
  });
}

export async function getSortieView(
  shareToken: string,
  viewerId: string | null,
): Promise<SortieView | null> {
  const db = createD1Database();
  const [sortie] = await db
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, shareToken))
    .limit(1);
  if (!sortie) {
    return null;
  }
  const organizerRows = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, sortie.organizerId))
    .limit(1);

  const participantRows = await db
    .select({
      participant: schema.sortieParticipants,
      user: {
        name: schema.users.name,
        email: schema.users.email,
        image: schema.users.image,
      },
    })
    .from(schema.sortieParticipants)
    .leftJoin(
      schema.users,
      eq(schema.users.id, schema.sortieParticipants.userId),
    )
    .where(eq(schema.sortieParticipants.sortieId, sortie.id))
    .orderBy(asc(schema.sortieParticipants.id));

  const participants: ParticipantView[] = participantRows.map((row) => ({
    id: row.participant.id,
    name:
      row.user?.name
      ?? (row.participant.displayName || row.participant.email || "Guest"),
    email: row.user?.email ?? row.participant.email,
    image: row.user?.image ?? null,
    role: row.participant.role,
    isSelf: viewerId !== null && row.participant.userId === viewerId,
    joined: row.participant.userId !== null,
    syncedAt: row.participant.syncedAt,
    syncError: row.participant.syncError,
    availability:
      row.participant.syncedAt !== null
        ? "google"
        : row.participant.userId === null
          ? "sample"
          : "unknown",
  }));

  // Signed out: the shape of the plan, nothing from anyone's calendar.
  if (!viewerId) {
    return {
      id: sortie.id,
      title: sortie.title,
      note: sortie.note,
      status: sortie.status,
      placeName: sortie.placeName,
      placeQuery: sortie.placeQuery,
      placeLat: sortie.placeLat,
      placeLng: sortie.placeLng,
      timezone: sortie.timezone,
      horizonStart: sortie.horizonStart,
      horizonDays: sortie.horizonDays,
      durationMinutes: sortie.durationMinutes,
      shareToken: sortie.shareToken,
      proposedStart: sortie.proposedStart,
      eventId: sortie.eventId,
      eventLink: sortie.eventLink,
      organizerName: organizerRows[0]?.name ?? "Someone",
      isOrganizer: false,
      participants,
      busy: [],
      conflicts: [],
      createdAt: sortie.createdAt.getTime(),
    };
  }

  const busyRows = participants.length === 0
    ? []
    : await db
        .select()
        .from(schema.sortieBusy)
        .where(
          inArray(
            schema.sortieBusy.participantId,
            participants.map((entry) => entry.id),
          ),
        );

  const busy: BusyView[] = participants.map((entry) => ({
    participantId: entry.id,
    intervals:
      entry.availability === "sample"
        ? demoBusyFor(entry.email || String(entry.id), sortie.horizonDays)
        : busyRows
            .filter((row) => row.participantId === entry.id)
            .map((row) => ({ startsAt: row.startsAt, endsAt: row.endsAt })),
  }));

  const conflictRows = await db
    .select()
    .from(schema.sortieConflicts)
    .where(
      and(
        eq(schema.sortieConflicts.sortieId, sortie.id),
      ),
    )
    .orderBy(desc(schema.sortieConflicts.detectedAt));

  return {
    id: sortie.id,
    title: sortie.title,
    note: sortie.note,
    status: sortie.status,
    placeName: sortie.placeName,
    placeQuery: sortie.placeQuery,
    placeLat: sortie.placeLat,
    placeLng: sortie.placeLng,
    timezone: sortie.timezone,
    horizonStart: sortie.horizonStart,
    horizonDays: sortie.horizonDays,
    durationMinutes: sortie.durationMinutes,
    shareToken: sortie.shareToken,
    proposedStart: sortie.proposedStart,
    eventId: sortie.eventId,
    eventLink: sortie.eventLink,
    organizerName: organizerRows[0]?.name ?? "Someone",
    isOrganizer: sortie.organizerId === viewerId,
    participants,
    busy,
    conflicts: conflictRows.flatMap((row) => {
      const person = participants.find(
        (entry) => entry.id === row.participantId,
      );
      return person
        ? [
            {
              participantId: row.participantId,
              name: person.name,
              startsAt: row.startsAt,
              endsAt: row.endsAt,
            },
          ]
        : [];
    }),
    createdAt: sortie.createdAt.getTime(),
  };
}

/** Joins the signed-in person to a sortie through its share link. */
export async function joinSortie(
  shareToken: string,
  user: { id: string; name: string; email: string },
): Promise<{ id: number } | null> {
  const db = createD1Database();
  const [sortie] = await db
    .select({ id: schema.sorties.id })
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, shareToken))
    .limit(1);
  if (!sortie) {
    return null;
  }
  const existing = await db
    .select()
    .from(schema.sortieParticipants)
    .where(
      and(
        eq(schema.sortieParticipants.sortieId, sortie.id),
        or(
          eq(schema.sortieParticipants.userId, user.id),
          eq(schema.sortieParticipants.email, user.email),
        ),
      ),
    );
  const now = new Date();

  if (existing.length === 0) {
    await db.insert(schema.sortieParticipants).values({
      sortieId: sortie.id,
      userId: user.id,
      role: "guest",
      displayName: user.name,
      email: user.email,
      createdAt: now,
    });
    return { id: sortie.id };
  }

  // An invited row claims this identity: fill the user in rather than
  // duplicating the person into two rows.
  const claimed = existing.find((row) => row.userId === null);
  if (claimed) {
    await db
      .update(schema.sortieParticipants)
      .set({ userId: user.id, displayName: user.name })
      .where(eq(schema.sortieParticipants.id, claimed.id));
  }
  return { id: sortie.id };
}

export async function leaveSortie(
  sortieId: number,
  userId: string,
): Promise<void> {
  const db = createD1Database();
  await db
    .delete(schema.sortieParticipants)
    .where(
      and(
        eq(schema.sortieParticipants.sortieId, sortieId),
        eq(schema.sortieParticipants.userId, userId),
        eq(schema.sortieParticipants.role, "guest"),
      ),
    );
}

type SyncOutcome = "synced" | "failed" | "skipped";

interface SyncOneInput {
  db: ReturnType<typeof createD1Database>;
  sortie: typeof schema.sorties.$inferSelect;
  row: {
    participant: typeof schema.sortieParticipants.$inferSelect;
    scope: string | null | undefined;
  };
  now: number;
  timeMin: number;
  timeMax: number;
}

const syncOne = (input: SyncOneInput): Effect.Effect<SyncOutcome> =>
  Effect.gen(function* () {
    const { db, sortie, row, now, timeMin, timeMax } = input;
    const participant = row.participant;

    if (participant.userId === null) {
      return "skipped" as const;
    }
    if (row.scope?.includes("googleapis.com/auth/calendar") !== true) {
      yield* Effect.promise(() =>
        db
          .update(schema.sortieParticipants)
          .set({ syncError: "No calendar grant on this account." })
          .where(eq(schema.sortieParticipants.id, participant.id)),
      );
      return "skipped" as const;
    }

    const read = Effect.gen(function* () {
      const accessToken = yield* googleAccessToken(participant.userId as string);
      return yield* fetchFreeBusy({
        accessToken,
        timeMin,
        timeMax,
        timeZone: sortie.timezone,
      });
    });

    return yield* read.pipe(
      Effect.flatMap((intervals) =>
        Effect.gen(function* () {
          yield* Effect.promise(() =>
            persistBusy(sortie.id, participant.id, intervals, now),
          );
          yield* Effect.promise(() =>
            db
              .update(schema.sortieParticipants)
              .set({ syncedAt: now, syncError: null })
              .where(eq(schema.sortieParticipants.id, participant.id)),
          );
          return "synced" as const;
        }),
      ),
      Effect.catch((failure) =>
        Effect.gen(function* () {
          yield* Effect.promise(() =>
            db
              .update(schema.sortieParticipants)
              .set({ syncError: failure.message })
              .where(eq(schema.sortieParticipants.id, participant.id)),
          );
          return "failed" as const;
        }),
      ),
    );
  });

export const syncAvailability = (input: {
  sortieId: number;
  requesterId: string;
  force?: boolean;
}): Effect.Effect<{ synced: number; failed: number }> =>
  Effect.gen(function* () {
  const db = createD1Database();
  const [sortie] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.id, input.sortieId))
      .limit(1),
  );
  if (!sortie) {
    return { synced: 0, failed: 0 };
  }
  const rows = yield* Effect.promise(() =>
    db
      .select({
        participant: schema.sortieParticipants,
        scope: schema.accounts.scope,
      })
      .from(schema.sortieParticipants)
      .leftJoin(
        schema.accounts,
        and(
          eq(schema.accounts.userId, schema.sortieParticipants.userId),
          eq(schema.accounts.providerId, "google"),
        ),
      )
      .where(eq(schema.sortieParticipants.sortieId, sortie.id)),
  );

  const timeMin = zonedHour(sortie.horizonStart, 0, sortie.timezone);
  const lastDay = dateRange(sortie.horizonStart, sortie.horizonDays).at(-1);
  const timeMax = zonedHour(
    lastDay ?? sortie.horizonStart,
    23,
    sortie.timezone,
  ) + 60 * 60 * 1000;

  const now = Date.now();
  const due = rows.filter((row) => {
    const participant = row.participant;
    if (participant.userId === null) {
      return false;
    }
    const fresh =
      participant.syncedAt !== null
      && now - participant.syncedAt < SYNC_TTL_MS;
    return input.force === true || !fresh;
  });

  const results = yield* Effect.forEach(
    due,
    (row) => syncOne({ db, sortie, row, now, timeMin, timeMax }),
    { concurrency: 4 },
  );

  return {
    synced: results.filter((outcome) => outcome === "synced").length,
    failed: results.filter((outcome) => outcome === "failed").length,
  };
});

async function persistBusy(
  sortieId: number,
  participantId: number,
  intervals: BusyInterval[],
  now: number,
): Promise<void> {
  const db = createD1Database();
  const previous = await db
    .select()
    .from(schema.sortieBusy)
    .where(eq(schema.sortieBusy.participantId, participantId));

  const key = (start: number, end: number): string => `${start}:${end}`;
  const before = new Set(
    previous.map((row) => key(row.startsAt, row.endsAt)),
  );
  const after = new Set(intervals.map((row) => key(row.startsAt, row.endsAt)));

  const added = intervals.filter(
    (interval) => !before.has(key(interval.startsAt, interval.endsAt)),
  );
  const removed = previous.filter(
    (row) => !after.has(key(row.startsAt, row.endsAt)),
  );

  if (removed.length > 0) {
    await db
      .delete(schema.sortieBusy)
      .where(
        and(
          eq(schema.sortieBusy.participantId, participantId),
          inArray(
            schema.sortieBusy.id,
            removed.map((row) => row.id),
          ),
        ),
      );
  }
  if (added.length > 0) {
    await db.insert(schema.sortieBusy).values(
      added.map((interval) => ({
        participantId,
        startsAt: interval.startsAt,
        endsAt: interval.endsAt,
        firstSeenAt: now,
      })),
    );
    // Only a *new* block on a sortie that already has a settled date is a
    // conflict worth flagging; before that the grid simply re-scores.
    await db
      .insert(schema.sortieConflicts)
      .values(
        added.map((interval) => ({
          sortieId,
          participantId,
          startsAt: interval.startsAt,
          endsAt: interval.endsAt,
          detectedAt: now,
        })),
      )
      .onConflictDoNothing();
  }
}

export const scheduleSortie = (input: {
  shareToken: string;
  requesterId: string;
  startsAt: number;
}): Effect.Effect<
  { eventId: string; eventLink: string | null; templateUrl: string },
  SortieNotFound | EventCreationFailed
> =>
  Effect.gen(function* () {
    const db = createD1Database();
    const [sortie] = yield* Effect.promise(() =>
      db
        .select()
        .from(schema.sorties)
        .where(eq(schema.sorties.shareToken, input.shareToken))
        .limit(1),
    );
    if (!sortie) {
      return yield* new SortieNotFound({
        message: "This sortie no longer exists.",
      });
    }

    const endsAt = input.startsAt + sortie.durationMinutes * 60 * 1000;
    const rows = yield* Effect.promise(() =>
      db
        .select({
          participant: schema.sortieParticipants,
          email: schema.users.email,
        })
        .from(schema.sortieParticipants)
        .leftJoin(
          schema.users,
          eq(schema.users.id, schema.sortieParticipants.userId),
        )
        .where(eq(schema.sortieParticipants.sortieId, sortie.id)),
    );

    const guests = rows
      .map((row) => row.email ?? row.participant.email)
      .filter((email) => Boolean(email))
      .map((email) => ({ email }));

    const recapUrl = `${SITE}/s/${sortie.shareToken}`;

    const created = yield* Effect.gen(function* () {
      const accessToken = yield* googleAccessToken(input.requesterId);
      return yield* insertSortieEvent({
        accessToken,
        title: sortie.title,
        note: sortie.note,
        placeName: sortie.placeName || sortie.placeQuery,
        startsAt: input.startsAt,
        endsAt,
        timeZone: sortie.timezone,
        guests,
        recapUrl,
      });
    }).pipe(
      Effect.mapError(
        (failure) =>
          new EventCreationFailed({
            message: failure.message,
            slotSaved: true,
          }),
      ),
      Effect.tapError(() =>
        Effect.promise(() =>
          db
            .update(schema.sorties)
            .set({
              proposedStart: input.startsAt,
              status: "planning",
              eventId: null,
              eventLink: null,
              updatedAt: new Date(),
            })
            .where(eq(schema.sorties.id, sortie.id)),
        ),
      ),
    );

    yield* Effect.promise(() =>
      db
        .update(schema.sorties)
        .set({
          proposedStart: input.startsAt,
          status: "scheduled",
          eventId: created.eventId,
          eventLink: created.htmlLink,
          updatedAt: new Date(),
        })
        .where(eq(schema.sorties.id, sortie.id)),
    );

    return {
      eventId: created.eventId,
      eventLink: created.htmlLink,
      templateUrl: `${SITE}/s/${sortie.shareToken}`,
    };
  });
