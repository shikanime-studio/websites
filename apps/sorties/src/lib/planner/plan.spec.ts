// @vitest-environment node
import type { LinkedAccount } from "./calendar";
import type { Interval } from "./planner";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Exit, Layer } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { Database } from "../database";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../scopes";
import { Calendar, CalendarUnavailable } from "./calendar";
import {
  chooseDate,
  FRESH_MS,
  getPlan,
  leaveSortie,
  refreshPlan,
  setPlace,
  setWindow,
} from "./plan";
import { instantAt } from "./zone";

const migrations = readdirSync("migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(`migrations/${name}`, "utf8"));

/** The database of the app, made by its own migrations. */
function openDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  for (const migration of migrations) sqlite.exec(migration);
  return drizzle<schema.Schema>((sql, params, method) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    const rows = statement.all(...(params as string[])) as unknown as unknown[];
    return Promise.resolve({
      rows: (method === "get" ? rows[0] : rows) as unknown[],
    });
  });
}

const TOKEN = "0123456789abcdef01234567";
const ZONE = "Europe/Paris";
const NOW = Date.parse("2026-06-01T08:00:00Z");
const at = (wall: string) => instantAt(wall, ZONE);

interface World {
  /** What Google answers for someone, or null when it refuses. */
  busy: Map<string, readonly Interval[] | null>;
  reads: string[];
  events: Array<{ guests: readonly string[] } & Interval>;
}

const fakeCalendar = (world: World) =>
  Layer.succeed(Calendar, {
    busy: ({ userId }: LinkedAccount) => {
      world.reads.push(userId);
      const busy = world.busy.get(userId);
      return busy
        ? Effect.succeed(busy)
        : Effect.fail(new CalendarUnavailable({ cause: "refused" }));
    },
    create: ({ userId }: LinkedAccount, event) => {
      if (world.busy.get(userId) === null) {
        return Effect.fail(new CalendarUnavailable({ cause: "refused" }));
      }
      world.events.push(event);
      return Effect.succeed({ id: "event", link: "https://calendar.test/1" });
    },
  });

const scopes = { read: FREE_BUSY_SCOPE, write: EVENTS_SCOPE };

/** An outing run by `owner`, that `guest` joined, and nothing to do with `stranger`. */
async function outing(linked: Record<string, ReadonlyArray<"read" | "write">>) {
  const db = openDatabase();
  const now = new Date(NOW);
  for (const id of ["owner", "guest", "stranger"]) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
  }
  for (const [userId, allowed] of Object.entries(linked)) {
    await db.insert(schema.accounts).values({
      id: `google-${userId}`,
      accountId: userId,
      providerId: "google",
      userId,
      scope: ["openid", ...allowed.map((each) => scopes[each])].join(","),
      createdAt: now,
      updatedAt: now,
    });
  }
  await db.insert(schema.sorties).values({
    title: "Picnic",
    kind: "outing",
    status: "accepted",
    photographerId: "owner",
    clientId: "owner",
    timezone: ZONE,
    shareToken: TOKEN,
    windowStart: "2026-06-02",
    windowDays: 3,
    invitees: JSON.stringify([
      { name: "Aiko", email: "aiko@example.com" },
      { name: "", email: "guest@example.com" },
    ]),
    createdAt: now,
    updatedAt: now,
  });
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: 1, userId: "guest", createdAt: now });
  const world: World = { busy: new Map(), reads: [], events: [] };
  const run = <A, E>(
    effect: Effect.Effect<A, E, Calendar | Database>,
    when = NOW,
  ) =>
    Effect.runPromiseExit(
      Effect.gen(function* () {
        yield* TestClock.setTime(when);
        return yield* effect;
      }).pipe(
        Effect.provide([
          fakeCalendar(world),
          Layer.succeed(Database, db),
          TestClock.layer(),
        ]),
      ),
    );
  return { db, world, run };
}

const valueOf = <A, E>(exit: Exit.Exit<A, E>): A => {
  if (Exit.isFailure(exit)) throw new Error(String(exit.cause));
  return exit.value;
};

const both = { owner: ["read", "write"], guest: ["read"] } as const;

describe("who sees what", () => {
  it("tells a visitor nothing about the people or their calendars", async () => {
    const { run, world } = await outing(both);
    world.busy.set("owner", [
      { startsAt: at("2026-06-02T10:00"), endsAt: at("2026-06-02T12:00") },
    ]);
    world.busy.set("guest", []);
    await run(refreshPlan(TOKEN, "owner", true));
    for (const viewer of [null, "stranger"]) {
      const plan = valueOf(await run(getPlan(TOKEN, viewer)));
      expect(plan).toMatchObject({ viewer: "visitor", people: [], guests: [] });
      expect(JSON.stringify(plan)).not.toContain("example.com");
    }
  });

  it("lets nobody but the owner settle the date, and no stranger read", async () => {
    const { run } = await outing(both);
    const startsAt = at("2026-06-02T10:00");
    const window = {
      token: TOKEN,
      windowStart: "2026-06-05",
      windowDays: 2,
      durationMinutes: 60,
    };
    for (const viewer of ["guest", "stranger"]) {
      for (const attempt of [
        chooseDate(viewer, { token: TOKEN, startsAt, writeEvent: false }),
        setWindow(viewer, window),
      ]) {
        expect(Exit.isFailure(await run(attempt))).toBe(true);
      }
    }
    expect(
      Exit.isFailure(await run(refreshPlan(TOKEN, "stranger", true))),
    ).toBe(true);
    expect(valueOf(await run(getPlan(TOKEN, "owner")))).toMatchObject({
      shootingDate: null,
      windowStart: "2026-06-02",
    });
  });

  it("drops a guest from the invited once they joined", async () => {
    const { run } = await outing({});
    const plan = valueOf(await run(getPlan(TOKEN, "guest")));
    expect(plan.guests.map((guest) => guest.email)).toEqual([
      "aiko@example.com",
    ]);
  });
});

describe("the place", () => {
  const degrees = (most: number) =>
    fc.option(fc.integer({ min: -most, max: most }), { nil: undefined });
  const place = fc.record({
    locationName: fc.string(),
    locationQuery: fc.string(),
    locationLat: degrees(90),
    locationLng: degrees(180),
  });
  const kept = async ({ db }: Awaited<ReturnType<typeof outing>>) => {
    const [sortie] = await db.select().from(schema.sorties);
    const { locationName, locationQuery, locationLat, locationLng } = sortie!;
    return { locationName, locationQuery, locationLat, locationLng };
  };

  it("is the last one the owner gave, with nothing of the one before", async () => {
    const world = await outing({});
    await fc.assert(
      fc.asyncProperty(place, async (next) => {
        valueOf(await world.run(setPlace("owner", { token: TOKEN, ...next })));
        expect(await kept(world)).toEqual({
          ...next,
          locationLat: next.locationLat ?? null,
          locationLng: next.locationLng ?? null,
        });
      }),
    );
  });

  it("is not for anyone else to change", async () => {
    const world = await outing({});
    const before = await kept(world);
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("guest", "stranger"),
        place,
        async (viewer, next) => {
          const exit = await world.run(
            setPlace(viewer, { token: TOKEN, ...next }),
          );
          expect(Exit.isFailure(exit)).toBe(true);
          expect(await kept(world)).toEqual(before);
        },
      ),
    );
  });
});

describe("reading the calendars", () => {
  it("never takes a calendar that was not read for a free one", async () => {
    const { run, world } = await outing({ owner: ["read"] });
    world.busy.set("owner", null);
    await run(refreshPlan(TOKEN, "guest", false));
    const plan = valueOf(await run(getPlan(TOKEN, "guest")));
    expect(plan.people.map(({ id, calendar }) => [id, calendar])).toEqual([
      ["owner", "failed"],
      ["guest", "unshared"],
    ]);
    expect(world.reads).toEqual(["owner"]);
  });

  it("reads again only once what it knows is old, or when asked", async () => {
    const { run, world } = await outing({ owner: ["read"] });
    world.busy.set("owner", []);
    await run(refreshPlan(TOKEN, "owner", false));
    await run(refreshPlan(TOKEN, "owner", false), NOW + FRESH_MS - 1000);
    expect(world.reads).toHaveLength(1);
    await run(refreshPlan(TOKEN, "owner", true), NOW + FRESH_MS - 1000);
    expect(world.reads).toHaveLength(2);
    await run(refreshPlan(TOKEN, "owner", false), NOW + 3 * FRESH_MS);
    expect(world.reads).toHaveLength(3);
  });

  it("ends up with what the calendar said last, whatever it said before", async () => {
    const calendar = fc.uniqueArray(
      fc
        .tuple(fc.integer({ min: 0, max: 60 }), fc.integer({ min: 1, max: 5 }))
        .map(([hour, length]) => ({
          startsAt: at("2026-06-02T00:00") + hour * 3_600_000,
          endsAt: at("2026-06-02T00:00") + (hour + length) * 3_600_000,
        })),
      { selector: (each) => `${each.startsAt}-${each.endsAt}`, maxLength: 60 },
    );
    const sorted = (busy: readonly Interval[]) =>
      busy.map((each) => `${each.startsAt}-${each.endsAt}`).sort();
    await fc.assert(
      fc.asyncProperty(
        fc.array(calendar, { minLength: 1, maxLength: 3 }),
        async (answers) => {
          const { run, world } = await outing({ owner: ["read"] });
          for (const [index, busy] of answers.entries()) {
            world.busy.set("owner", busy);
            await run(refreshPlan(TOKEN, "owner", true), NOW + index);
          }
          const plan = valueOf(await run(getPlan(TOKEN, "owner")));
          expect(sorted(plan.people[0]?.busy ?? [])).toEqual(
            sorted(answers.at(-1) ?? []),
          );
        },
      ),
      { numRuns: 25 },
    );
  });
});

describe("choosing the date", () => {
  const startsAt = at("2026-06-03T14:30");

  it("keeps the time on the clock, schedules, and tells the others", async () => {
    const { db, run, world } = await outing(both);
    world.busy.set("owner", []);
    expect(
      valueOf(
        await run(
          chooseDate("owner", { token: TOKEN, startsAt, writeEvent: true }),
        ),
      ),
    ).toEqual({ event: "written", leftEvent: false });
    const [sortie] = await db.select().from(schema.sorties);
    expect(sortie).toMatchObject({
      shootingDate: "2026-06-03T14:30",
      status: "scheduled",
      eventId: "event",
    });
    const told = await db.select().from(schema.notifications);
    expect(told.map((each) => each.userId)).toEqual(["guest"]);
    // Everyone once, the owner not at all: the event is in their calendar.
    expect(world.events[0]?.guests).toEqual([
      "guest@example.com",
      "aiko@example.com",
    ]);
  });

  it("keeps the date when the event cannot be written, and says so", async () => {
    const { db, run, world } = await outing(both);
    world.busy.set("owner", null);
    expect(
      valueOf(
        await run(
          chooseDate("owner", { token: TOKEN, startsAt, writeEvent: true }),
        ),
      ).event,
    ).toBe("failed");
    const [sortie] = await db.select().from(schema.sorties);
    expect(sortie).toMatchObject({
      shootingDate: "2026-06-03T14:30",
      eventId: null,
    });
  });

  it("refuses a day outside the window, or one that has passed", async () => {
    const { run } = await outing(both);
    for (const [when, now] of [
      [at("2026-06-01T23:30"), NOW],
      [at("2026-06-05T00:00"), NOW],
      [startsAt, startsAt + 1],
    ] as const) {
      const exit = await run(
        chooseDate("owner", {
          token: TOKEN,
          startsAt: when,
          writeEvent: false,
        }),
        now,
      );
      expect(Exit.isFailure(exit)).toBe(true);
    }
  });

  it("points out what comes in the way afterwards, and not what was there", async () => {
    const { run, world } = await outing(both);
    const known = { startsAt: startsAt - 3_600_000, endsAt: startsAt + 1 };
    const added = { startsAt: startsAt + 60_000, endsAt: startsAt + 600_000 };
    world.busy.set("owner", []);
    world.busy.set("guest", [known]);
    await run(refreshPlan(TOKEN, "owner", true));
    await run(
      chooseDate("owner", { token: TOKEN, startsAt, writeEvent: false }),
      NOW + 1000,
    );
    world.busy.set("guest", [known, added]);
    await run(refreshPlan(TOKEN, "owner", true), NOW + 5000);
    const plan = valueOf(await run(getPlan(TOKEN, "owner")));
    expect(plan.people.map((person) => person.clashes)).toEqual([[], [added]]);
  });
});

describe("leaving", () => {
  it("takes the person and their busy times along, but never the owner", async () => {
    const { db, run, world } = await outing(both);
    world.busy.set("owner", []);
    world.busy.set("guest", [
      { startsAt: at("2026-06-02T10:00"), endsAt: at("2026-06-02T12:00") },
    ]);
    await run(refreshPlan(TOKEN, "owner", true));
    expect(Exit.isFailure(await run(leaveSortie("owner", TOKEN)))).toBe(true);
    expect(Exit.isSuccess(await run(leaveSortie("guest", TOKEN)))).toBe(true);
    expect(await db.select().from(schema.sortieBusy)).toEqual([]);
    expect(valueOf(await run(getPlan(TOKEN, "guest"))).viewer).toBe("visitor");
  });
});
