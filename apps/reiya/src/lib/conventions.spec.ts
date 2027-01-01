import { Day } from "@shikanime-studio/std";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  conventionAddress,
  dayAt,
  daysText,
  isConventionAddress,
  isOver,
  readDays,
  readPoint,
  readSlug,
  readTimeZone,
  readWebsite,
  soonestFirst,
} from "./conventions";

const moment = fc
  .date({
    min: new Date("0001-01-01T00:00:00Z"),
    max: new Date("9999-12-31T23:59:59Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString());

const words = fc.array(fc.stringMatching(/^[a-z0-9]{1,8}$/), {
  minLength: 1,
  maxLength: 8,
});

describe("the address of a convention", () => {
  it("is told apart from that of anything else", async () => {
    await fc.assert(
      fc.property(words, fc.webPath(), (name, path) => {
        const slug = name.join("-");
        expect(isConventionAddress(conventionAddress(slug))).toBe(true);
        for (const kind of ["items", "artists", "characters"]) {
          expect(isConventionAddress(`/${kind}/${slug}`)).toBe(false);
          expect(isConventionAddress(`/${kind}${path}`)).toBe(false);
        }
      }),
    );
  });
});

describe("readSlug", () => {
  it("reads back every name made of words", async () => {
    await fc.assert(
      fc.property(words, (parts) => {
        const slug = parts.join("-");
        expect(readSlug(slug)).toBe(slug);
      }),
    );
  });

  it("gives a name that an address holds as it is, or none", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        const slug = readSlug(text);
        expect(slug === null || encodeURIComponent(slug) === text).toBe(true);
      }),
    );
  });
});

describe("readDays", () => {
  it("never ends before it starts, and keeps the first day", async () => {
    await fc.assert(
      fc.property(moment, fc.oneof(moment, fc.string()), (start, end) => {
        const days = readDays(start, end);
        expect(Option.fromNullOr(days?.from ?? null)).toEqual(
          Day.ofMoment(start),
        );
        expect(days !== null && days.to >= days.from).toBe(true);
      }),
    );
  });
});

describe("daysText", () => {
  it("says the year of the days, in every language", async () => {
    await fc.assert(
      fc.property(
        moment,
        moment,
        fc.constantFrom("en-GB", "fr-FR", "ja-JP"),
        (start, end, language) => {
          const days = readDays(start, end);
          if (days === null) throw new Error("Expected days");
          expect(daysText(days, language)).toContain(
            String(Number(days.to.slice(0, 4))),
          );
        },
      ),
    );
  });
});

describe("readWebsite", () => {
  it("keeps the addresses of the web", async () => {
    await fc.assert(
      fc.property(fc.webUrl(), (url) => {
        expect(readWebsite(url)).toBe(new URL(url).href);
      }),
    );
  });

  it("leaves out whatever else a browser could open", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("javascript:", "data:", "file:", "blob:", ""),
        fc.string(),
        (scheme, rest) => {
          const website = readWebsite(`${scheme}${rest}`);
          expect(website === null || /^https?:/.test(website)).toBe(true);
        },
      ),
    );
  });
});

describe("readTimeZone", () => {
  it("gives a zone that dates can be written in, or none", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.constantFrom(...Intl.supportedValuesOf("timeZone")),
          fc.string(),
        ),
        (text) => {
          const zone = readTimeZone(text);
          if (zone === null) return;
          expect(readTimeZone(zone)).toBe(zone);
        },
      ),
    );
  });

  it("knows every zone the browser lists", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...Intl.supportedValuesOf("timeZone")),
        (zone) => {
          expect(readTimeZone(zone)).not.toBeNull();
        },
      ),
    );
  });
});

describe("readPoint", () => {
  const degrees = fc.option(fc.double({ min: -400, max: 400 }));

  it("gives a whole point on the globe, or none", async () => {
    await fc.assert(
      fc.property(degrees, degrees, (lat, lng) => {
        const isOnGlobe =
          lat !== null &&
          lng !== null &&
          Math.abs(lat) <= 90 &&
          Math.abs(lng) <= 180;
        expect(readPoint(lat, lng)).toEqual(isOnGlobe ? { lat, lng } : null);
      }),
    );
  });
});

describe("soonestFirst", () => {
  const day = moment.map((text) => text.slice(0, 10));
  const event = fc
    .tuple(day, day)
    .map((days) => [...days].sort())
    .map(([startsOn = "", endsOn = ""]) => ({ startsOn, endsOn }));

  it("keeps every convention, and puts none that is over before one to come", async () => {
    await fc.assert(
      fc.property(fc.array(event), day, (events, today) => {
        const sorted = soonestFirst(events, today);
        expect(new Set(sorted)).toEqual(new Set(events));
        expect(sorted).toHaveLength(events.length);
        const over = sorted.map(({ endsOn }) => endsOn < today);
        expect(over).toEqual([...over].sort((a, b) => Number(a) - Number(b)));
      }),
    );
  });

  it("goes by the first day of those to come", async () => {
    await fc.assert(
      fc.property(fc.array(event), day, (events, today) => {
        const starts = soonestFirst(events, today)
          .filter(({ endsOn }) => endsOn >= today)
          .map(({ startsOn }) => startsOn);
        expect(starts).toEqual([...starts].sort());
      }),
    );
  });
});

describe("dayAt", () => {
  const now = fc.date({
    min: new Date("2000-01-01T00:00:00Z"),
    max: new Date("2100-01-01T00:00:00Z"),
    noInvalidDate: true,
  });

  it("is the day in UTC where no zone is known", async () => {
    await fc.assert(
      fc.property(now, fc.constantFrom(null, "", "Nowhere"), (at, zone) => {
        expect(dayAt(at, zone)).toBe(at.toISOString().slice(0, 10));
      }),
    );
  });

  it("is that of a clock on the wall there", async () => {
    await fc.assert(
      fc.property(now, (at) => {
        // Japan is nine hours ahead all year.
        const there = new Date(at.getTime() + 9 * 3_600_000);
        expect(dayAt(at, "Asia/Tokyo")).toBe(there.toISOString().slice(0, 10));
      }),
    );
  });
});

describe("isOver", () => {
  it("is over from the day after its last one, and never before", async () => {
    await fc.assert(
      fc.property(moment, moment, moment, (first, second, third) => {
        const [from, to] = [first, second]
          .map((text) => text.slice(0, 10))
          .sort();
        const days = readDays(from ?? "", to ?? "");
        const today = third.slice(0, 10);
        expect(isOver(days, today)).toBe(today > (to ?? ""));
      }),
    );
  });

  it("is never over without days", async () => {
    await fc.assert(
      fc.property(moment, (today) => {
        expect(isOver(null, today.slice(0, 10))).toBe(false);
      }),
    );
  });
});
