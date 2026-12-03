import { eq } from "drizzle-orm";
import * as schema from "../schema";
import { createAuth } from "./auth";
import { createD1Database } from "./db";

/**
 * The Google Calendar surface we use, hand-rolled over fetch: free/busy to
 * read availability and events.insert to write the one event a sortie needs.
 * No SDK — the worker bundle stays small and the two calls are trivial.
 */

const FREEBUSY = "https://www.googleapis.com/calendar/v3/freeBusy";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

export interface BusyInterval {
  startsAt: number;
  endsAt: number;
}

/**
 * The error a caller sees when Google refuses. Kept as a narrow type so the
 * UI can tell "you never granted calendars" from "Google hiccuped".
 */
export class GoogleCalendarError extends Error {
  readonly reason: "not_connected" | "expired" | "quota" | "unknown";

  constructor(reason: GoogleCalendarError["reason"], message: string) {
    super(message);
    this.name = "GoogleCalendarError";
    this.reason = reason;
  }
}

/**
 * A live Google access token for this user, refreshed through better-auth when
 * it has aged out. Returns null when there is no Google account row at all.
 */
export async function googleAccessToken(userId: string): Promise<string> {
  const db = createD1Database();
  const auth = createAuth(db);
  const accounts = await db
    .select({
      id: schema.accounts.id,
      providerId: schema.accounts.providerId,
      scope: schema.accounts.scope,
    })
    .from(schema.accounts)
    .where(eq(schema.accounts.userId, userId));
  const google = accounts.find((row) => row.providerId === "google");
  if (!google) {
    throw new GoogleCalendarError(
      "not_connected",
      "No Google account is linked to this sign-in.",
    );
  }
  try {
    const token = await auth.api.getAccessToken({
      body: { accountId: google.id },
    });
    if (!token.accessToken) {
      throw new GoogleCalendarError(
        "not_connected",
        "Google did not return an access token.",
      );
    }
    return token.accessToken;
  } catch (cause) {
    if (cause instanceof GoogleCalendarError) {
      throw cause;
    }
    throw new GoogleCalendarError(
      "expired",
      "The Google grant has expired. Sign in again to reconnect the calendar.",
    );
  }
}

interface FreeBusyCalendar {
  busy?: Array<{ start?: string; end?: string }>;
  errors?: Array<{ reason?: string; domain?: string }>;
}

interface FreeBusyResponse {
  /** Keyed by the calendar id we asked for — here always "primary". */
  calendars?: {
    primary?: FreeBusyCalendar;
  };
}

/**
 * Busy intervals for one person between two instants. Empty array means the
 * calendar was read and is clear; a thrown error means it was not read at all,
 * which is a different thing and must not be drawn as free.
 */
export async function fetchFreeBusy(input: {
  accessToken: string;
  timeMin: number;
  timeMax: number;
  timeZone: string;
}): Promise<BusyInterval[]> {
  const response = await fetch(FREEBUSY, {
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
  });
  if (response.status === 401 || response.status === 403) {
    throw new GoogleCalendarError(
      "expired",
      "Google refused the calendar read. Reconnect the calendar to continue.",
    );
  }
  if (response.status === 429) {
    throw new GoogleCalendarError(
      "quota",
      "Google is rate-limiting calendar reads. Try again in a minute.",
    );
  }
  if (!response.ok) {
    throw new GoogleCalendarError(
      "unknown",
      `Google free/busy failed (${String(response.status)}).`,
    );
  }
  const body = (await response.json()) as FreeBusyResponse;
  const calendar = body.calendars?.primary;
  const failure = calendar?.errors?.[0];
  if (failure) {
    throw new GoogleCalendarError(
      "unknown",
      `Google free/busy reported ${failure.reason ?? "an error"}.`,
    );
  }
  return (calendar?.busy ?? []).flatMap((interval) => {
    if (!interval.start || !interval.end) {
      return [];
    }
    return [
      {
        startsAt: new Date(interval.start).getTime(),
        endsAt: new Date(interval.end).getTime(),
      },
    ];
  });
}

export interface CreatedEvent {
  eventId: string;
  htmlLink: string | null;
}

/**
 * Writes the sortie to the organizer's calendar and invites the guests.
 * `sendUpdates: "all"` is what makes the invitation arrive by email; the
 * event is the deliverable, so Google has to send it.
 */
export async function insertSortieEvent(input: {
  accessToken: string;
  title: string;
  note: string;
  placeName: string;
  startsAt: number;
  endsAt: number;
  timeZone: string;
  guests: Array<{ email: string }>;
  recapUrl: string;
}): Promise<CreatedEvent> {
  const response = await fetch(
    `${EVENTS}?sendUpdates=all&conferenceDataVersion=0`,
    {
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
    },
  );
  if (response.status === 401 || response.status === 403) {
    throw new GoogleCalendarError(
      "expired",
      "Google refused to create the event. Reconnect the calendar to continue.",
    );
  }
  if (!response.ok) {
    const detail = await response.text();
    throw new GoogleCalendarError(
      "unknown",
      `Google rejected the event (${String(response.status)}): ${detail.slice(0, 200)}`,
    );
  }
  const body = (await response.json()) as {
    id?: string;
    htmlLink?: string;
  };
  if (!body.id) {
    throw new GoogleCalendarError("unknown", "Google created no event id.");
  }
  return { eventId: body.id, htmlLink: body.htmlLink ?? null };
}
