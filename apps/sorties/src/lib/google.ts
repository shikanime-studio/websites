import { eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../schema";
import { createAuth } from "./auth";
import { createD1Database } from "./db";
import { CalendarUnavailable } from "./errors";

const FREEBUSY = "https://www.googleapis.com/calendar/v3/freeBusy";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

export interface BusyInterval {
  startsAt: number;
  endsAt: number;
}

export interface CreatedEvent {
  eventId: string;
  htmlLink: string | null;
}

interface FreeBusyCalendar {
  busy?: Array<{ start?: string; end?: string }>;
  errors?: Array<{ reason?: string; domain?: string }>;
}

interface FreeBusyResponse {
  calendars?: { primary?: FreeBusyCalendar };
}

interface EventResponse {
  id?: string;
  htmlLink?: string;
}

const statusReason = (status: number): CalendarUnavailable["reason"] => {
  if (status === 401 || status === 403) {
    return "expired";
  }
  return status === 429 ? "quota" : "unknown";
};

export const googleAccessToken = (
  userId: string,
): Effect.Effect<string, CalendarUnavailable> =>
  Effect.gen(function* () {
    const db = createD1Database();
    const accounts = yield* Effect.promise(() =>
      db
        .select({
          id: schema.accounts.id,
          providerId: schema.accounts.providerId,
        })
        .from(schema.accounts)
        .where(eq(schema.accounts.userId, userId)),
    );
    const google = accounts.find((row) => row.providerId === "google");
    if (!google) {
      return yield* new CalendarUnavailable({
        reason: "not_connected",
        message: "No Google account is linked to this sign-in.",
      });
    }
    const token = yield* Effect.tryPromise({
      try: () => createAuth(db).api.getAccessToken({ body: { accountId: google.id } }),
      catch: () =>
        new CalendarUnavailable({
          reason: "expired",
          message:
            "The Google grant has expired. Sign in again to reconnect the calendar.",
        }),
    });
    if (!token.accessToken) {
      return yield* new CalendarUnavailable({
        reason: "not_connected",
        message: "Google did not return an access token.",
      });
    }
    return token.accessToken;
  });

const toIntervals = (calendar: FreeBusyCalendar | undefined): BusyInterval[] =>
  (calendar?.busy ?? []).flatMap((interval) =>
    interval.start && interval.end
      ? [
          {
            startsAt: new Date(interval.start).getTime(),
            endsAt: new Date(interval.end).getTime(),
          },
        ]
      : [],
  );

export const fetchFreeBusy = (input: {
  accessToken: string;
  timeMin: number;
  timeMax: number;
  timeZone: string;
}): Effect.Effect<BusyInterval[], CalendarUnavailable> =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: () =>
        fetch(FREEBUSY, {
          method: "POST",
          headers: {
            authorization: `Bearer ${input.accessToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            timeMin: new Date(input.timeMin).toISOString(),
            timeMax: new Date(input.timeMax).toISOString(),
            timeZone: input.timeZone,
            items: [{ id: "primary" }],
          }),
        }),
      catch: () =>
        new CalendarUnavailable({
          reason: "unknown",
          message: "Google free/busy could not be reached.",
        }),
    });
    if (!response.ok) {
      return yield* new CalendarUnavailable({
        reason: statusReason(response.status),
        message: `Google free/busy refused the read (${String(response.status)}).`,
      });
    }
    const body = yield* Effect.tryPromise({
      try: () => response.json() as Promise<FreeBusyResponse>,
      catch: () =>
        new CalendarUnavailable({
          reason: "unknown",
          message: "Google free/busy returned an unreadable body.",
        }),
    });
    const calendar = body.calendars?.primary;
    const failure = calendar?.errors?.[0];
    if (failure) {
      return yield* new CalendarUnavailable({
        reason: "unknown",
        message: `Google free/busy reported ${failure.reason ?? "an error"}.`,
      });
    }
    return toIntervals(calendar);
  });

export const insertSortieEvent = (input: {
  accessToken: string;
  title: string;
  note: string;
  placeName: string;
  startsAt: number;
  endsAt: number;
  timeZone: string;
  guests: ReadonlyArray<{ email: string }>;
  recapUrl: string;
}): Effect.Effect<CreatedEvent, CalendarUnavailable> =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: () =>
        fetch(`${EVENTS}?sendUpdates=all`, {
          method: "POST",
          headers: {
            authorization: `Bearer ${input.accessToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            summary: input.title,
            location: input.placeName,
            description: [input.note, `Recap: ${input.recapUrl}`]
              .filter(Boolean)
              .join("\n\n"),
            start: {
              dateTime: new Date(input.startsAt).toISOString(),
              timeZone: input.timeZone,
            },
            end: {
              dateTime: new Date(input.endsAt).toISOString(),
              timeZone: input.timeZone,
            },
            attendees: input.guests
              .filter((guest) => Boolean(guest.email))
              .map((guest) => ({ email: guest.email })),
            reminders: { useDefault: true },
          }),
        }),
      catch: () =>
        new CalendarUnavailable({
          reason: "unknown",
          message: "Google Calendar could not be reached.",
        }),
    });
    if (!response.ok) {
      const detail = yield* Effect.promise(() => response.text());
      return yield* new CalendarUnavailable({
        reason: statusReason(response.status),
        message: `Google rejected the event (${String(response.status)}): ${detail.slice(0, 200)}`,
      });
    }
    const body = yield* Effect.tryPromise({
      try: () => response.json() as Promise<EventResponse>,
      catch: () =>
        new CalendarUnavailable({
          reason: "unknown",
          message: "Google created an event but returned no body.",
        }),
    });
    if (!body.id) {
      return yield* new CalendarUnavailable({
        reason: "unknown",
        message: "Google created no event id.",
      });
    }
    return { eventId: body.id, htmlLink: body.htmlLink ?? null };
  });
