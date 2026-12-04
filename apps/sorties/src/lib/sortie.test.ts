import { describe, expect, it } from "vitest";
import {
  buildGrid,
  calendarTemplateUrl,
  createShareToken,
  dateRange,
  findWindows,
  formatDuration,
  formatSpan,
  formatTime,
  initialsOf,
  isShareToken,
  mapEmbedUrl,
  mapLinkUrl,
  parseInvitees,
  timeZoneOffset,
  todayIn,
  weekdayOf,
  zonedHour,
} from "./sortie";

const TZ = "Europe/Paris";
const HOUR = 60 * 60 * 1000;
const SLOT = 30 * 60 * 1000;

describe("timezone arithmetic", () => {
  it("reads a wall-clock hour as an instant, winter and summer", () => {
    // Paris is UTC+1 in January and UTC+2 in July.
    expect(
      new Date(zonedHour("2026-01-15", 8, TZ)).toISOString(),
    ).toBe("2026-01-15T07:00:00.000Z");
    expect(
      new Date(zonedHour("2026-07-15", 8, TZ)).toISOString(),
    ).toBe("2026-07-15T06:00:00.000Z");
  });

  it("survives the spring-forward day, which is only 23 hours long", () => {
    expect(timeZoneOffset(new Date("2026-03-29T12:00:00Z"), TZ)).toBe(2 * HOUR);
    // 23:00 local on the short day lands at 21:00Z, not 22:00Z.
    expect(
      new Date(zonedHour("2026-03-29", 23, TZ)).toISOString(),
    ).toBe("2026-03-29T21:00:00.000Z");
  });

  it("survives the fall-back day, which is 25 hours long", () => {
    expect(timeZoneOffset(new Date("2026-10-25T12:00:00Z"), TZ)).toBe(HOUR);
    expect(
      new Date(zonedHour("2026-10-25", 23, TZ)).toISOString(),
    ).toBe("2026-10-25T22:00:00.000Z");
  });

  it("names a day in the sortie's zone, not the server's", () => {
    // 23:30Z on the 3rd is already the 4th in Paris.
    expect(todayIn(TZ, Date.parse("2026-12-03T23:30:00Z"))).toBe("2026-12-04");
    expect(todayIn("UTC", Date.parse("2026-12-03T23:30:00Z"))).toBe(
      "2026-12-03",
    );
  });

  it("generates a date range across a year boundary", () => {
    expect(dateRange("2026-12-30", 3)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
  });

  it("knows what weekday a date is", () => {
    expect(weekdayOf("2026-12-03")).toBe(4); // Thursday
    expect(weekdayOf("2026-12-06")).toBe(0); // Sunday
  });
});

describe("the availability grid", () => {
  const days = ["2026-12-04", "2026-12-05"];
  const grid = buildGrid({
    days,
    timeZone: TZ,
    people: [
      {
        participantId: 1,
        name: "Ada",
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
        intervals: [
          {
            startsAt: zonedHour("2026-12-05", 0, TZ),
            endsAt: zonedHour("2026-12-05", 23, TZ),
          },
        ],
      },
    ],
  });

  it("draws 08:00 to 23:00 in half-hour slots", () => {
    expect(grid[0]?.slots).toHaveLength(30);
  });

  it("counts a blocked hour as exactly two slots", () => {
    expect(grid[0]?.slots.filter((slot) => slot.free === 2)).toHaveLength(28);
  });

  it("does not block a slot that merely touches the busy interval", () => {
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
    expect(ten?.free).toBe(1);
    const nine = boundary[0]?.slots.find(
      (slot) => slot.start === zonedHour("2026-12-04", 9, TZ),
    );
    expect(nine?.free).toBe(0);
  });

  it("leaves out slots that are already in the past", () => {
    const trimmed = buildGrid({
      days: ["2026-12-04"],
      timeZone: TZ,
      people: [],
      notBefore: zonedHour("2026-12-04", 20, TZ),
    });
    // 20:00 to 23:00 is six half-hour slots, twelve hours into the day.
    expect(trimmed[0]?.slots).toHaveLength(6);
    expect(trimmed[0]?.trimmedHours).toBe(12);
  });

  it("reports an all-day block as nobody free, not everybody", () => {
    expect(grid[1]?.slots.every((slot) => slot.busyIds.includes(2))).toBe(true);
    expect(grid[1]?.slots.some((slot) => slot.free === 2)).toBe(false);
  });

  it("draws nothing for a day that is entirely behind us", () => {
    const empty = buildGrid({
      days: ["2026-12-04"],
      timeZone: TZ,
      people: [],
      notBefore: zonedHour("2026-12-05", 0, TZ),
    });
    expect(empty[0]?.slots).toHaveLength(0);
  });
});

describe("finding windows", () => {
  const day = "2026-12-07";
  const grid = buildGrid({
    days: [day],
    timeZone: TZ,
    people: [
      {
        participantId: 1,
        name: "A",
        intervals: [
          // Busy 10:00-12:00, free otherwise.
          {
            startsAt: zonedHour(day, 10, TZ),
            endsAt: zonedHour(day, 12, TZ),
          },
        ],
      },
      { participantId: 2, name: "B", intervals: [] },
    ],
  });

  it("returns one candidate per run, starting when the run starts", () => {
    const windows = findWindows({ grid, requiredIds: [1, 2], minSlots: 4 });
    expect(windows.length).toBeGreaterThan(0);
    expect(windows[0]?.start).toBe(zonedHour(day, 8, TZ));
  });

  it("bounds the candidate to the requested length, not the whole run", () => {
    const windows = findWindows({ grid, requiredIds: [1, 2], minSlots: 4 });
    const first = windows[0];
    expect(first?.end).toBe((first?.start ?? 0) + 4 * SLOT);
  });

  it("records how much slack the run has, for the 'clear until' hint", () => {
    const windows = findWindows({ grid, requiredIds: [1, 2], minSlots: 4 });
    // 08:00 to 10:00 is four slots; the run is exactly that long.
    expect(windows[0]?.isExact).toBe(true);
    expect(windows[0]?.slots).toBe(4);
  });

  it("skips runs shorter than the minimum", () => {
    // Only the 09:00-10:00 gap is free before the block; 08:00-09:00 is two
    // slots, and nothing else is long enough at minSlots 6 on this day.
    const windows = findWindows({ grid, requiredIds: [1, 2], minSlots: 30 });
    expect(windows).toHaveLength(0);
  });

  it("returns nothing when a required person has no data at all", () => {
    const windows = findWindows({ grid, requiredIds: [1, 2, 99], minSlots: 2 });
    expect(windows).toHaveLength(0);
  });

  it("ranks earlier runs first", () => {
    const windows = findWindows({ grid, requiredIds: [1, 2], minSlots: 2 });
    const starts = windows.map((window) => window.start);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
  });
});

describe("invites and tokens", () => {
  it("accepts 'Name <email>', bare emails, and mixed separators", () => {
    const { invitees, invalid } = parseInvitees(
      "Ada <ada@example.com>, blaise@example.com\nnope",
    );
    expect(invitees).toEqual([
      { name: "Ada", email: "ada@example.com" },
      { name: "", email: "blaise@example.com" },
    ]);
    expect(invalid).toEqual(["nope"]);
  });

  it("dedupes the same address written twice", () => {
    const { invitees } = parseInvitees(
      "a@example.com, A@Example.com, other@example.com",
    );
    expect(invitees.map((entry) => entry.email)).toEqual([
      "a@example.com",
      "other@example.com",
    ]);
  });

  it("treats an empty list as no invitees, not as an error", () => {
    expect(parseInvitees("   ")).toEqual({ invitees: [], invalid: [] });
  });

  it("mints a 32-character hex token and rejects anything else", () => {
    const token = createShareToken();
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect(isShareToken(token)).toBe(true);
    expect(isShareToken("nope")).toBe(false);
    expect(isShareToken("0".repeat(31))).toBe(false);
    expect(isShareToken("Z".repeat(32))).toBe(false);
  });

  it("does not repeat a token across a hundred draws", () => {
    const tokens = new Set<string>();
    for (let draw = 0; draw < 100; draw += 1) {
      tokens.add(createShareToken());
    }
    expect(tokens.size).toBe(100);
  });
});

describe("presentation", () => {
  it("writes a duration the way a person says it", () => {
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(90)).toBe("1h30");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(150)).toBe("2h30");
    expect(formatDuration(240)).toBe("4h");
  });

  it("names a span in the sortie's zone", () => {
    const span = formatSpan(
      zonedHour("2026-12-04", 19, TZ),
      zonedHour("2026-12-04", 21, TZ),
      TZ,
    );
    expect(span).toContain("19:00");
    expect(span).toContain("21:00");
  });

  it("formats an instant in the requested zone, not the host's", () => {
    const instant = Date.parse("2026-12-04T18:00:00Z");
    expect(formatTime(instant, TZ)).toBe("19:00");
    expect(formatTime(instant, "UTC")).toBe("18:00");
  });

  it("makes initials of one or two words", () => {
    expect(initialsOf("Ada Lovelace")).toBe("AL");
    expect(initialsOf("cher")).toBe("CH");
    expect(initialsOf("  ")).toBe("?");
  });
});

describe("calendar and map handoff", () => {
  it("builds a Google Calendar template link with the right span", () => {
    const url = calendarTemplateUrl({
      title: "Ramen",
      startsAt: Date.parse("2026-12-04T18:00:00Z"),
      endsAt: Date.parse("2026-12-04T20:00:00Z"),
      timeZone: TZ,
      location: "Kodawari",
      details: "Bring cash",
      guests: ["ada@example.com"],
    });
    expect(url.startsWith("https://calendar.google.com/calendar/render?")).toBe(
      true,
    );
    expect(url).toContain("dates=20261204T180000Z%2F20261204T200000Z");
    expect(url).toContain("add=ada%40example.com");
    expect(url).toContain("ctz=Europe%2FParis");
  });

  it("omits guests when there are none", () => {
    const url = calendarTemplateUrl({
      title: "Ramen",
      startsAt: Date.parse("2026-12-04T18:00:00Z"),
      endsAt: Date.parse("2026-12-04T20:00:00Z"),
      timeZone: TZ,
      location: "",
      details: "",
      guests: [],
    });
    expect(url).not.toContain("add=");
  });

  it("prefers coordinates over a text query for the map", () => {
    expect(
      mapEmbedUrl({ query: "somewhere", lat: 48.85, lng: 2.35 }),
    ).toContain("48.85%2C2.35");
    expect(
      mapEmbedUrl({ query: "Tokyo Big Sight", lat: null, lng: null }),
    ).toBe("https://www.google.com/maps?q=Tokyo%20Big%20Sight&z=14&output=embed");
  });

  it("builds a maps link that opens the same place", () => {
    const link = mapLinkUrl({ query: "Kodawari", lat: null, lng: null });
    expect(link).toContain("google.com/maps/search");
    expect(link).toContain("Kodawari");
  });
});
