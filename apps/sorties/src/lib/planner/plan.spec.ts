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
import { instantAt, wallTime } from "./zone";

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

/** Any minute from a day before the days that are asked about to a day after. */
const minutes = fc
  .integer({ min: 0, max: 5 * 24 * 60 - 1 })
  .map((minute) => at("2026-06-01T00:00") + minute * 60_000);
const intervals = fc
  .record({
    startsAt: minutes,
    minutes: fc.integer({ min: 1, max: 8 * 60 }),
  })
  .map(({ startsAt, minutes }) => ({
    startsAt,
    endsAt: startsAt + minutes * 60_000,
  }));
const keyOf = (each: Interval) => `${each.startsAt}-${each.endsAt}`;
const sorted = (busy: readonly Interval[]) => busy.map(keyOf).sort();
/** Every run has a database of its own. */
const someRuns = { numRuns: 25 };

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

  /** Everything that can be asked, and who of these three may. */
  const viewers = ["owner", "guest", "stranger"] as const;
  const questions = {
    getPlan: { may: viewers, ask: (who: string) => getPlan(TOKEN, who) },
    refreshPlan: {
      may: ["owner", "guest"],
      ask: (who: string) => refreshPlan(TOKEN, who, true),
    },
    setWindow: {
      may: ["owner"],
      ask: (who: string) =>
        setWindow(who, {
          token: TOKEN,
          windowStart: "2026-06-05",
          windowDays: 2,
          durationMinutes: 60,
        }),
    },
    chooseDate: {
      may: ["owner"],
      ask: (who: string) =>
        chooseDate(who, {
          token: TOKEN,
          startsAt: at("2026-06-02T10:00"),
          writeEvent: true,
        }),
    },
    // Without its owner, a sortie would have nobody to run it. Who already left
    // is a stranger, and may be asking again because the answer was lost.
    leaveSortie: {
      may: ["guest", "stranger"],
      ask: (who: string) => leaveSortie(who, TOKEN),
    },
  } as const;

  it.each(
    Object.entries(questions).flatMap(([name, { may, ask }]) =>
      viewers.map((who) => ({
        name,
        who,
        ask,
        isAllowed: (may as readonly string[]).includes(who),
      })),
    ),
  )("$name, asked by the $who: $isAllowed", async ({ who, ask, isAllowed }) => {
    const { db, run, world } = await outing(both);
    world.busy.set("owner", []).set("guest", []);
    const state = async () =>
      JSON.stringify([
        await db.select().from(schema.sorties),
        await db.select().from(schema.sortieAttendees),
        await db.select().from(schema.sortieCalendars),
        await db.select().from(schema.notifications),
        world,
      ]);
    const before = await state();
    const exit = await run<unknown, unknown>(ask(who));
    expect(Exit.isSuccess(exit)).toBe(isAllowed);
    // Who is turned away has changed nothing on the way, nor has a stranger.
    if (!isAllowed || who === "stranger") expect(await state()).toBe(before);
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
    const visits = fc.array(
      fc.record({
        // The database keeps whole seconds.
        wait: fc
          .oneof(
            fc.constantFrom(0, FRESH_MS / 1000 - 1, FRESH_MS / 1000),
            fc.integer({ min: 0, max: (3 * FRESH_MS) / 1000 }),
          )
          .map((seconds) => seconds * 1000),
        force: fc.boolean(),
        answers: fc.boolean(),
      }),
      { maxLength: 8 },
    );
    await fc.assert(
      fc.asyncProperty(visits, async (all) => {
        const { run, world } = await outing({ owner: ["read"] });
        let now = NOW;
        let lastRead = -Infinity;
        let reads = 0;
        for (const { wait, force, answers } of all) {
          now += wait;
          world.busy.set("owner", answers ? [] : null);
          await run(refreshPlan(TOKEN, "owner", force), now);
          if (force || now - lastRead >= FRESH_MS) {
            reads += 1;
            // What could not be read is tried again right away.
            lastRead = answers ? now : -Infinity;
          }
          expect(world.reads).toHaveLength(reads);
        }
      }),
      someRuns,
    );
  });

  it("ends up with what the calendar said last, whatever it said before", async () => {
    const calendar = fc.uniqueArray(intervals, {
      selector: keyOf,
      maxLength: 60,
    });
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
      someRuns,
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

  it("takes any time to come in the days asked about, and no other", async () => {
    await fc.assert(
      fc.asyncProperty(minutes, minutes, async (when, now) => {
        const { db, run } = await outing(both);
        const exit = await run(
          chooseDate("owner", {
            token: TOKEN,
            startsAt: when,
            writeEvent: false,
          }),
          now,
        );
        const day = wallTime(when, ZONE).slice(0, 10);
        const isOffered =
          when >= now && day >= "2026-06-02" && day <= "2026-06-04";
        expect(Exit.isSuccess(exit)).toBe(isOffered);
        const [sortie] = await db.select().from(schema.sorties);
        expect(sortie?.shootingDate).toBe(
          isOffered ? wallTime(when, ZONE) : null,
        );
      }),
      { numRuns: 60 },
    );
  });

  it("points out what comes in the way afterwards, and not what was there", async () => {
    const calendar = fc.uniqueArray(intervals, {
      selector: keyOf,
      maxLength: 8,
    });
    await fc.assert(
      fc.asyncProperty(calendar, calendar, async (known, later) => {
        const { run, world } = await outing(both);
        world.busy.set("owner", []);
        world.busy.set("guest", known);
        await run(refreshPlan(TOKEN, "owner", true));
        await run(
          chooseDate("owner", { token: TOKEN, startsAt, writeEvent: false }),
          NOW + 1000,
        );
        const old = new Set(known.map(keyOf));
        const added = later.filter((each) => !old.has(keyOf(each)));
        world.busy.set("guest", [...known, ...added]);
        await run(refreshPlan(TOKEN, "owner", true), NOW + 5000);
        const plan = valueOf(await run(getPlan(TOKEN, "owner")));
        const endsAt = startsAt + plan.durationMinutes * 60_000;
        const inTheWay = added.filter(
          (each) => each.startsAt < endsAt && each.endsAt > startsAt,
        );
        expect(plan.people.map(({ clashes }) => sorted(clashes))).toEqual([
          [],
          sorted(inTheWay),
        ]);
      }),
      someRuns,
    );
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
    // The first answer may get lost, and the call is then made again.
    expect(Exit.isSuccess(await run(leaveSortie("guest", TOKEN)))).toBe(true);
    expect(await db.select().from(schema.sortieBusy)).toEqual([]);
    expect(valueOf(await run(getPlan(TOKEN, "guest"))).viewer).toBe("visitor");
  });
});
