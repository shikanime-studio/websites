/**
 * A hand-rolled self-check for the planning model. It is not a test framework
 * run; it is the shortest way to prove the slot maths against real DST edges
 * without pulling a browser in.
 *
 *     pnpm test
 */
import assert from "node:assert/strict";
import {
  buildGrid,
  calendarTemplateUrl,
  dateRange,
  findWindows,
  formatSpan,
  initialsOf,
  isShareToken,
  mapEmbedUrl,
  parseInvitees,
  timeZoneOffset,
  todayIn,
  weekdayOf,
  zonedHour,
} from "./sortie";

const TZ = "Europe/Paris";
const HOUR = 60 * 60 * 1000;

/* --- date arithmetic ---------------------------------------------------- */

assert.equal(weekdayOf("2026-12-03"), 4, "2026-12-03 is a Thursday");
assert.deepEqual(dateRange("2026-12-30", 3), [
  "2026-12-30",
  "2026-12-31",
  "2027-01-01",
], "dateRange crosses the year boundary");

// Winter is UTC+1, summer is UTC+2.
assert.equal(timeZoneOffset(new Date("2026-01-15T12:00:00Z"), TZ), HOUR);
assert.equal(timeZoneOffset(new Date("2026-07-15T12:00:00Z"), TZ), 2 * HOUR);

// 08:00 local is 07:00Z in winter and 06:00Z in summer.
assert.equal(
  new Date(zonedHour("2026-01-15", 8, TZ)).toISOString(),
  "2026-01-15T07:00:00.000Z",
);
assert.equal(
  new Date(zonedHour("2026-07-15", 8, TZ)).toISOString(),
  "2026-07-15T06:00:00.000Z",
);

// DST spring-forward: 2026-03-29 has 23 hours, so 23:00 local is 21:00Z.
assert.equal(
  new Date(zonedHour("2026-03-29", 23, TZ)).toISOString(),
  "2026-03-29T21:00:00.000Z",
  "the spring-forward day ends an hour early",
);

assert.equal(todayIn(TZ, Date.parse("2026-12-03T23:30:00Z")), "2026-12-04");

/* --- the grid ----------------------------------------------------------- */

const days = ["2026-12-04", "2026-12-05"];
// 15 slots a day (08:00 → 23:00 at 30 min).
const grid = buildGrid({
  days,
  timeZone: TZ,
  people: [
    {
      participantId: 1,
      name: "Ada",
      // Blocked 09:00–10:00 local on the 4th.
      intervals: [
        {
          startsAt: zonedHour("2026-12-04", 9, TZ),
          endsAt: zonedHour("2026-12-04", 10, TZ),
        },
      ],
    },
    {
      participantId: 2,
      name: "Blaise",
      // All day on the 5th.
      intervals: [
        {
          startsAt: zonedHour("2026-12-05", 0, TZ),
          endsAt: zonedHour("2026-12-05", 23, TZ),
        },
      ],
    },
  ],
});

assert.equal(grid.length, 2);
assert.equal(grid[0]?.slots.length, 30, "08:00–23:00 is fifteen hours");
assert.equal(
  grid[0]?.slots.filter((slot) => slot.free === 2).length,
  28,
  "Ada's hour blocks exactly two slots",
);
assert.equal(
  grid[1]?.slots.filter((slot) => slot.free === 2).length,
  0,
  "Blaise's all-day block covers every drawn slot, so nothing is fully clear",
);
assert.equal(
  grid[1]?.slots.filter((slot) => slot.busyIds.includes(2)).length,
  grid[1]?.slots.length,
  "every slot on the 5th lists Blaise as blocked",
);
assert.equal(
  grid[0]?.slots.filter((slot) => slot.busyIds.includes(2)).length,
  0,
  "Blaise has nothing on the 4th",
);

// A slot boundary is inclusive-exclusive: an event ending 10:00 frees 10:00.
const boundary = buildGrid({
  days: ["2026-12-04"],
  timeZone: TZ,
  people: [
    {
      participantId: 3,
      name: "C",
      intervals: [
        {
          startsAt: zonedHour("2026-12-04", 9, TZ),
          endsAt: zonedHour("2026-12-04", 10, TZ),
        },
      ],
    },
  ],
});
const ten = boundary[0]?.slots.find(
  (slot) => slot.start === zonedHour("2026-12-04", 10, TZ),
);
assert.equal(ten?.free, 1, "a 10:00-ending event does not block the 10:00 slot");

/* --- windows ------------------------------------------------------------ */

const windows = findWindows({
  grid,
  requiredIds: [1, 2],
  minSlots: 2,
});
assert.ok(windows.length > 0, "a two-hour window exists on the 4th");
assert.equal(
  windows[0]?.start,
  zonedHour("2026-12-04", 8, TZ),
  "the earliest window starts when the day opens",
);

/* --- invites and tokens -------------------------------------------------- */

const parsed = parseInvitees("Ada <ada@example.com>, blaise@example.com\nnope");
assert.equal(parsed.invitees.length, 2);
assert.deepEqual(parsed.invalid, ["nope"]);
assert.equal(parsed.invitees[0]?.name, "Ada");
assert.equal(parsed.invitees[1]?.email, "blaise@example.com");

assert.equal(isShareToken("0123456789abcdef0123456789abcdef"), true);
assert.equal(isShareToken("not-a-token"), false);

/* --- presentation -------------------------------------------------------- */

assert.equal(initialsOf("Ada Lovelace"), "AL");
assert.equal(initialsOf("cher"), "CH");
assert.equal(initialsOf("   "), "?");

const span = formatSpan(
  zonedHour("2026-12-04", 19, TZ),
  zonedHour("2026-12-04", 21, TZ),
  TZ,
);
assert.ok(span.includes("19:00"), `span names the start hour (${span})`);
assert.ok(span.includes("21:00"), `span names the end hour (${span})`);

const template = calendarTemplateUrl({
  title: "Ramen",
  startsAt: Date.parse("2026-12-04T18:00:00Z"),
  endsAt: Date.parse("2026-12-04T20:00:00Z"),
  timeZone: TZ,
  location: "Kodawari",
  details: "Bring cash",
  guests: ["ada@example.com"],
});
assert.ok(template.startsWith("https://calendar.google.com/calendar/render?"));
assert.ok(template.includes("dates=20261204T180000Z%2F20261204T200000Z"));
assert.ok(template.includes("add=ada%40example.com"));

assert.equal(
  mapEmbedUrl({ query: "Tokyo Big Sight", lat: null, lng: null }),
  "https://www.google.com/maps?q=Tokyo%20Big%20Sight&z=14&output=embed",
);

console.warn("sortie model: all checks passed");
