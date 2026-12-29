import type { SortieStatus } from "../../schema";
import type { CalendarInput, Invitee } from "./sharing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { instantAt, wallTime } from "../planner/zone";
import {
  authorsOf,
  buildIcs,
  hasItsDayCome,
  parseInviteeInput,
  parseInvitees,
  progressStages,
  serializeInvitees,
  shareCalendarUrl,
  shootingInstant,
} from "./sharing";
import { SORTIE_STATUSES } from "./sortie";

const Minute = 60_000;
const Day = 24 * 60 * Minute;

const lower = fc.stringMatching(/^[a-z0-9]{1,12}$/);
const emails = fc
  .tuple(lower, lower, fc.constantFrom("com", "studio", "co.jp"))
  .map(([who, host, end]) => `${who}@${host}.${end}`);
const texts = fc.string({ unit: "binary", maxLength: 200 });
const invitees: fc.Arbitrary<Invitee> = fc.record({
  name: fc.string({ unit: "grapheme", maxLength: 40 }),
  email: emails,
});
const zones = fc.constantFrom(...Intl.supportedValuesOf("timeZone"), "UTC");
const instants = fc
  .integer({
    min: Date.UTC(2024, 0, 1) / Minute,
    max: Date.UTC(2036, 0, 1) / Minute,
  })
  .map((minutes) => minutes * Minute);
const dates = instants.map((instant) =>
  new Date(instant).toISOString().slice(0, 10),
);
/** A time that the clocks of its zone do show. */
const moments = fc.tuple(instants, zones).map(([instant, timeZone]) => ({
  timeZone,
  wall: wallTime(instant, timeZone),
}));
const events = fc.record<CalendarInput>({
  title: texts,
  details: texts,
  location: texts,
  shootingDate: moments.map(({ wall }) => wall),
  timeZone: zones,
  durationMinutes: fc.integer({ min: 15, max: 24 * 60 }),
  invitees: fc.array(invitees, { maxLength: 4 }),
  url: fc.webUrl(),
});

describe("invitee input", () => {
  /** How people type a guest: with or without a name, in any case. */
  const typed = (separator: string) =>
    fc
      .tuple(
        fc.stringMatching(/^[^\s,;<>](?:[^,;<>\n]{0,20}[^\s,;<>])?$/),
        emails,
        fc.boolean(),
        fc.boolean(),
      )
      .map(([name, email, isNamed, isLoud]) => {
        const written = isLoud ? email.toUpperCase() : email;
        return {
          text: `${isNamed ? `${name} <${written}>` : ` ${written} `}${separator}`,
          invitee: { name: isNamed ? name : "", email },
        };
      });
  const guests = fc.constantFrom(",", ";", "\n", " ,\n").chain(typed);

  it("finds everyone who was typed once, in order", async () => {
    await fc.assert(
      fc.property(fc.array(guests), (people) => {
        const once = people.filter(
          ({ invitee }, index) =>
            people.findIndex(
              (other) => other.invitee.email === invitee.email,
            ) === index,
        );
        expect(
          parseInviteeInput(people.map(({ text }) => text).join("")),
        ).toEqual({
          invitees: once.map(({ invitee }) => invitee),
          invalid: [],
        });
      }),
    );
  });

  it("hands back what is no address, as it was typed", async () => {
    await fc.assert(
      fc.property(guests, lower, ({ text, invitee }, word) => {
        expect(parseInviteeInput(`${text}${word}`)).toEqual({
          invitees: [invitee],
          invalid: [word],
        });
      }),
    );
  });

  it("is the same after it was stored", async () => {
    await fc.assert(
      fc.property(fc.array(invitees), (people) => {
        expect(parseInvitees(serializeInvitees(people))).toEqual(people);
      }),
    );
  });

  it("is only people with an address, whatever was stored", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.json(),
          fc
            .array(
              fc.record({
                name: fc.anything(),
                email: fc.oneof(
                  fc.string(),
                  // Close to an address, with the signs that part a list.
                  fc.string({ unit: fc.constantFrom(..."ab@@..,;<> ") }),
                ),
              }),
            )
            .map((all) => JSON.stringify(all)),
        ),
        (stored) => {
          for (const { name, email } of parseInvitees(stored)) {
            expect(typeof name).toBe("string");
            expect(parseInviteeInput(email).invalid).toEqual([]);
          }
        },
      ),
    );
  });
});

describe("shooting instant", () => {
  it("is when the clocks of the place show the time", async () => {
    await fc.assert(
      fc.property(moments, ({ wall, timeZone }) => {
        const instant = shootingInstant(wall, timeZone);
        expect(wallTime(instant?.getTime() ?? 0, timeZone)).toBe(wall);
      }),
    );
  });

  it("is nine in the morning there without a time", async () => {
    await fc.assert(
      fc.property(dates, zones, (date, timeZone) => {
        expect(shootingInstant(date, timeZone)).toEqual(
          shootingInstant(`${date}T09:00`, timeZone),
        );
      }),
    );
  });

  it("is nothing for a day that is not on the calendar", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc
            .tuple(
              fc.integer({ min: 2024, max: 2036 }),
              fc.integer({ min: 1, max: 12 }),
              fc.integer({ min: 1, max: 9 }),
            )
            .map(([year, month, past]) => {
              const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
              return `${String(year)}-${String(month).padStart(2, "0")}-${String(last + past)}`;
            }),
        ),
        zones,
        (text, timeZone) => {
          expect(shootingInstant(text, timeZone)).toBeNull();
        },
      ),
    );
  });
});

const stamp = (instant: number) =>
  `${new Date(instant).toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;

/** The instants that a calendar is told, by a reading of our own. */
const rangeOf = (input: CalendarInput) => {
  const start = shootingInstant(input.shootingDate, input.timeZone)!.getTime();
  return [stamp(start), stamp(start + input.durationMinutes * Minute)];
};

const wholeDay = (date: string) =>
  [0, 1].map((days) =>
    new Date(Date.parse(date) + days * Day)
      .toISOString()
      .slice(0, 10)
      .replaceAll("-", ""),
  );

describe("the link to Google Calendar", () => {
  const read = (input: CalendarInput) =>
    new URL(shareCalendarUrl(input)).searchParams;

  it("carries the time, the place, the page and every guest", async () => {
    await fc.assert(
      fc.property(events, (event) => {
        const said = read(event);
        expect(said.get("text")).toBe(event.title);
        expect(said.get("location")).toBe(event.location);
        expect(said.get("details")?.endsWith(event.url)).toBe(true);
        expect(said.get("dates")).toBe(rangeOf(event).join("/"));
        expect(said.get("add")).toBe(
          event.invitees.map(({ email }) => email).join(",") || null,
        );
      }),
    );
  });

  it("is that very day, wherever it is", async () => {
    await fc.assert(
      fc.property(events, dates, (event, shootingDate) => {
        expect(read({ ...event, shootingDate }).get("dates")).toBe(
          wholeDay(shootingDate).join("/"),
        );
      }),
    );
  });
});

describe("the calendar file", () => {
  const encoder = new TextEncoder();
  /** RFC 5545: a line that starts with a space goes on with the last one. */
  const linesOf = (file: string) =>
    file.replaceAll("\r\n ", "").split("\r\n").slice(0, -1);
  const valueOf = (lines: string[], name: string) =>
    lines
      .find((line) => line.startsWith(`${name}:`))
      ?.slice(name.length + 1)
      .replace(/\\(.)/g, (_, letter: string) =>
        letter === "n" ? "\n" : letter,
      );
  /** What a file can hold: no control characters but tabs and new lines. */
  const kept = (text: string) =>
    text.replace(/\r\n?/g, "\n").replace(/(?![\t\n])\p{Cc}/gu, "");
  const uids = lower.map((id) => `${id}@sorties.shikanime.studio`);

  it("is read back as what went in", async () => {
    await fc.assert(
      fc.property(events, uids, (event, uid) => {
        const lines = linesOf(buildIcs(event, uid));
        const [start, end] = rangeOf(event);
        expect(valueOf(lines, "UID")).toBe(uid);
        expect(valueOf(lines, "SUMMARY")).toBe(kept(event.title));
        expect(valueOf(lines, "LOCATION")).toBe(kept(event.location));
        expect(valueOf(lines, "DESCRIPTION")?.endsWith(event.url)).toBe(true);
        expect(valueOf(lines, "DTSTART")).toBe(start);
        expect(valueOf(lines, "DTEND")).toBe(end);
      }),
    );
  });

  it("is that very day, wherever it is", async () => {
    await fc.assert(
      fc.property(events, dates, uids, (event, shootingDate, uid) => {
        const lines = linesOf(buildIcs({ ...event, shootingDate }, uid));
        const [start, end] = wholeDay(shootingDate);
        expect(valueOf(lines, "DTSTART;VALUE=DATE")).toBe(start);
        expect(valueOf(lines, "DTEND;VALUE=DATE")).toBe(end);
      }),
    );
  });

  it("invites everyone under their own name, whatever is in it", async () => {
    await fc.assert(
      fc.property(events, uids, (event, uid) => {
        const guests = linesOf(buildIcs(event, uid))
          .filter((line) => line.startsWith("ATTENDEE"))
          .map((line) => {
            const [, name = "", email] =
              /^ATTENDEE;CN="([^"]*)";RSVP=TRUE:mailto:(.+)$/.exec(line) ?? [];
            return {
              // RFC 6868: how a name says a quote and a new line.
              name: name.replace(
                /\^(.)/g,
                (_, letter: string) =>
                  ({ n: "\n", "'": '"', "^": "^" })[letter] ?? "",
              ),
              email,
            };
          });
        expect(guests).toEqual(
          event.invitees.map(({ name, email }) => ({
            name: kept(name || email),
            email,
          })),
        );
      }),
    );
  });

  it("holds nothing that someone wrote into a field of theirs", async () => {
    const plain = linesOf(
      buildIcs(
        {
          title: "",
          details: "",
          location: "",
          shootingDate: "2026-11-14T15:30",
          timeZone: "UTC",
          durationMinutes: 60,
          invitees: [],
          url: "",
        },
        "",
      ),
    ).length;
    await fc.assert(
      fc.property(
        events,
        fc.constantFrom("\n", "\r", "\r\n"),
        uids,
        (event, newLine, uid) => {
          const forged = `${newLine}ATTENDEE:mailto:x@example.com${newLine}`;
          const file = buildIcs(
            {
              ...event,
              title: event.title + forged,
              location: event.location + forged,
              invitees: event.invitees.map((guest) => ({
                ...guest,
                name: guest.name + forged,
              })),
            },
            uid,
          );
          expect(linesOf(file)).toHaveLength(plain + event.invitees.length);
          expect(file.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
        },
      ),
    );
  });

  it("has no line over 75 bytes, and breaks no character", async () => {
    await fc.assert(
      fc.property(events, uids, (event, uid) => {
        for (const line of buildIcs(event, uid).split("\r\n")) {
          expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
          expect(line).not.toMatch(/\p{Surrogate}/u);
        }
      }),
    );
  });
});

/** Every state that a recap can be in: there are few enough to try them all. */
const now = Date.UTC(2026, 0, 1);
const recaps = SORTIE_STATUSES.flatMap((status) =>
  [null, -Day, 0, Day].flatMap((away) =>
    [0, 1, 42].map((photoCount) => ({ status, away, photoCount })),
  ),
);
const stagesOf = ({
  status,
  away,
  photoCount,
}: {
  status: SortieStatus;
  away: number | null;
  photoCount: number;
}) =>
  progressStages({
    status,
    photoCount,
    shootingDate: away === null ? null : "a date",
    shootingInstant: away === null ? null : new Date(now + away),
    now: new Date(now),
  });
const doneIn = (recap: (typeof recaps)[number]) =>
  new Set(
    stagesOf(recap)
      .filter(({ state }) => state === "done")
      .map(({ key }) => key),
  );

describe("who a sortie is from", () => {
  const names = fc.string({ minLength: 1, maxLength: 20 });

  it("names each person once, and the client of a shoot alone", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("shoot", "outing"),
        names,
        names,
        (kind, photographerName, clientName) => {
          const by = authorsOf({ kind, photographerName, clientName });
          const named =
            kind === "outing"
              ? [photographerName]
              : [...new Set([photographerName, clientName])];
          expect(Object.values(by.names)).toEqual(named);
        },
      ),
    );
  });
});

describe("the day of a sortie", () => {
  const planned = fc.constantFrom<SortieStatus>(
    "requested",
    "accepted",
    "scheduled",
  );

  it("comes at midnight there, whatever the hour of the sortie", async () => {
    await fc.assert(
      fc.property(moments, planned, ({ wall, timeZone }, status) => {
        const sortie = { status, shootingDate: wall, timezone: timeZone };
        const starts = instantAt(`${wall.slice(0, 10)}T00:00`, timeZone);
        expect(hasItsDayCome(sortie, starts)).toBe(true);
        expect(hasItsDayCome(sortie, starts - 1)).toBe(false);
        expect(hasItsDayCome(sortie, instantAt(wall, timeZone))).toBe(true);
      }),
    );
  });

  it("has come once it is over, and never without a date", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...SORTIE_STATUSES),
        zones,
        instants,
        (status, timezone, now) => {
          const isOver = status === "completed" || status === "delivered";
          expect(
            hasItsDayCome({ status, shootingDate: null, timezone }, now),
          ).toBe(isOver);
        },
      ),
    );
  });
});

describe("progress, in every state there is", () => {
  it("shows the first stage that is not done as the current one", () => {
    for (const recap of recaps) {
      const states = stagesOf(recap).map(({ state }) => state);
      const first = states.findIndex((state) => state !== "done");
      expect(states.indexOf("current")).toBe(first);
      expect(states.lastIndexOf("current")).toBe(first);
    }
  });

  it("says a stage is done exactly when it is", () => {
    for (const recap of recaps) {
      const { status, away, photoCount } = recap;
      const isDelivered = status === "delivered";
      const isCompleted = isDelivered || status === "completed";
      const done = doneIn(recap);
      expect(done.has("booked")).toBe(true);
      expect(done.has("scheduled")).toBe(away !== null);
      expect(done.has("shoot")).toBe(isCompleted || (away ?? 0) < 0);
      expect(done.has("processing")).toBe(isCompleted);
      expect(done.has("preview")).toBe(isDelivered || photoCount > 0);
      expect(done.has("delivered")).toBe(isDelivered);
    }
  });

  it("never takes a stage back as the sortie moves on", () => {
    const rank = (recap: (typeof recaps)[number]) => [
      SORTIE_STATUSES.indexOf(recap.status),
      recap.away === null ? -Infinity : -recap.away,
      recap.photoCount,
    ];
    for (const before of recaps) {
      for (const after of recaps) {
        const later = rank(after);
        if (rank(before).every((value, index) => value <= later[index]!)) {
          const done = doneIn(after);
          expect([...doneIn(before)].filter((key) => !done.has(key))).toEqual(
            [],
          );
        }
      }
    }
  });
});
