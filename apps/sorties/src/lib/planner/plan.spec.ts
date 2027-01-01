// @vitest-environment node
import type { CalendarTroubleType } from "@shikanime-studio/sorties-sdk/contract";
import type { LinkedAccount } from "./calendar";
import type { Interval } from "./planner";
import { Database } from "@shikanime-studio/platform";
import { CalendarTrouble } from "@shikanime-studio/sorties-sdk/contract";
import { Duration, Effect, Exit, Layer } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { usual } from "../../testings/policy";
import { Teller } from "../news/news";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../scopes";
import { Calendar, CalendarUnavailable } from "./calendar";
import {
  chooseDate,
  getPlan,
  leaveSortie,
  refreshPlan,
  setPlace,
  setWindow,
} from "./plan";
import { instantAt, wallTime } from "./zone";

const TOKEN = "0123456789abcdef01234567";
const freshMs = Duration.toMillis(usual.calendar.freshFor);
const refresh = (who: string, force: boolean) =>
  refreshPlan(who, { ...usual.calendar, token: TOKEN, force });
const ZONE = "Europe/Paris";
const NOW = Date.parse("2026-06-01T08:00:00Z");
const at = (wall: string) => instantAt(wall, ZONE);

interface World {
  /** What Google answers for someone, or null when it refuses. */
  busy: Map<string, readonly Interval[] | null>;
  /** Why it refuses. */
  trouble: CalendarTroubleType;
  reads: string[];
  /** The linked accounts that were read. */
  accounts: string[];
  told: Array<{ to: readonly string[]; key: string }>;
  events: Array<{ guests: readonly string[] } & Interval>;
}

const fakeCalendar = (world: World) =>
  Layer.succeed(Calendar, {
    busy: ({ id, userId }: LinkedAccount) => {
      world.reads.push(userId);
      world.accounts.push(id);
      const busy = world.busy.get(userId);
      return busy
        ? Effect.succeed(busy)
        : Effect.fail(
            new CalendarUnavailable({ trouble: world.trouble, cause: "test" }),
          );
    },
    create: ({ userId }: LinkedAccount, event) => {
      if (world.busy.get(userId) === null) {
        return Effect.fail(
          new CalendarUnavailable({ trouble: world.trouble, cause: "test" }),
        );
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
    id: "1",
    title: "Picnic",
    kind: "outing",
    status: "accepted",
    ledBy: "owner",
    requestedBy: "owner",
    timezone: ZONE,
    shareToken: TOKEN,
    windowStartsOn: "2026-06-02",
    windowDays: 3,
    guests: [
      { name: "Aiko", email: "aiko@example.com" },
      { name: "", email: "guest@example.com" },
    ],
    createdAt: now,
    updatedAt: now,
  });
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: "1", userId: "guest", createdAt: now });
  const world: World = {
    busy: new Map(),
    trouble: "unreachable",
    reads: [],
    accounts: [],
    events: [],
    told: [],
  };
  const run = <A, E>(
    effect: Effect.Effect<A, E, Calendar | Database.Database | Teller>,
    when = NOW,
  ) =>
    Effect.runPromiseExit(
      Effect.gen(function* () {
        yield* TestClock.setTime(when);
        return yield* effect;
      }).pipe(
        Effect.provide([
          fakeCalendar(world),
          Layer.succeed(Database.Database, db),
          Layer.succeed(Teller, (to, { key }) =>
            Effect.sync(() => {
              world.told.push({ to, key });
            }),
          ),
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
    await run(refresh("owner", true));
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
      ask: (who: string) => refresh(who, true),
    },
    setWindow: {
      may: ["owner"],
      ask: (who: string) =>
        setWindow(who, {
          token: TOKEN,
          windowStartsOn: "2026-06-05",
          windowDays: 2,
          durationMinutes: 60,
        }),
    },
    chooseDate: {
      may: ["owner"],
      ask: (who: string) =>
        chooseDate(who, {
          ...usual.page,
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
    locationAddress: fc.string(),
    locationLat: degrees(90),
    locationLng: degrees(180),
  });
  const kept = async ({ db }: Awaited<ReturnType<typeof outing>>) => {
    const [sortie] = await db.select().from(schema.sorties);
    const { locationName, locationAddress, locationLat, locationLng } = sortie!;
    return { locationName, locationAddress, locationLat, locationLng };
  };

  it("is the last one the owner gave, with nothing of the one before", async () => {
    const world = await outing({});
    await fc.assert(
      fc.asyncProperty(place, async (next) => {
        valueOf(await world.run(setPlace("owner", { token: TOKEN, ...next })));
        expect(await kept(world)).toEqual({
          locationName: next.locationName || null,
          locationAddress: next.locationAddress || null,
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
    await run(refresh("guest", false));
    const plan = valueOf(await run(getPlan(TOKEN, "guest")));
    expect(plan.people.map(({ id, calendar }) => [id, calendar])).toEqual([
      ["owner", "failed"],
      ["guest", "unshared"],
    ]);
    expect(world.reads).toEqual(["owner"]);
  });

  it("tells everyone what is wrong with their own calendar only", async () => {
    const { run, world } = await outing(both);
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...CalendarTrouble.literals),
        fc.boolean(),
        fc.boolean(),
        async (trouble, ownerReads, guestReads) => {
          world.trouble = trouble;
          world.busy.set("owner", ownerReads ? [] : null);
          world.busy.set("guest", guestReads ? [] : null);
          const asks = [
            ["owner", ownerReads],
            ["guest", guestReads],
          ] as const;
          for (const [who, reads] of asks) {
            expect(valueOf(await run(refresh(who, true)))).toEqual({
              trouble: reads ? null : trouble,
            });
          }
        },
      ),
      someRuns,
    );
  });

  it("reads the account that was connected last, of several", async () => {
    const ages = fc.uniqueArray(fc.integer({ min: 1, max: 1000 }), {
      minLength: 1,
      maxLength: 5,
    });
    await fc.assert(
      fc.asyncProperty(ages, async (all) => {
        const { db, run, world } = await outing({ owner: ["read"] });
        for (const age of all) {
          await db.insert(schema.accounts).values({
            id: `other-${String(age)}`,
            accountId: `other-${String(age)}`,
            providerId: "google",
            userId: "owner",
            scope: FREE_BUSY_SCOPE,
            createdAt: new Date(NOW),
            updatedAt: new Date(NOW + age * 1000),
          });
        }
        await run(refresh("owner", true));
        expect(world.accounts).toEqual([`other-${String(Math.max(...all))}`]);
      }),
      someRuns,
    );
  });

  it("reads again only once what it knows is old, or when asked", async () => {
    const visits = fc.array(
      fc.record({
        // The database keeps whole seconds.
        wait: fc
          .oneof(
            fc.constantFrom(0, freshMs / 1000 - 1, freshMs / 1000),
            fc.integer({ min: 0, max: (3 * freshMs) / 1000 }),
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
          await run(refresh("owner", force), now);
          if (force || now - lastRead >= freshMs) {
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
            await run(refresh("owner", true), NOW + index);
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
          chooseDate("owner", {
            ...usual.page,
            token: TOKEN,
            startsAt,
            writeEvent: true,
          }),
        ),
      ),
    ).toEqual({ event: "written", leftEvent: false });
    const [sortie] = await db.select().from(schema.sorties);
    expect(sortie).toMatchObject({
      startsLocal: "2026-06-03T14:30",
      googleEventId: "event",
    });
    expect(world.told).toEqual([{ to: ["guest"], key: "status/1" }]);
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
          chooseDate("owner", {
            ...usual.page,
            token: TOKEN,
            startsAt,
            writeEvent: true,
          }),
        ),
      ).event,
    ).toBe("failed");
    const [sortie] = await db.select().from(schema.sorties);
    expect(sortie).toMatchObject({
      startsLocal: "2026-06-03T14:30",
      googleEventId: null,
    });
  });

  it("takes any time to come, and moves the days when it is not in them", async () => {
    await fc.assert(
      fc.asyncProperty(minutes, minutes, async (when, now) => {
        const { db, run } = await outing(both);
        const exit = await run(
          chooseDate("owner", {
            ...usual.page,
            token: TOKEN,
            startsAt: when,
            writeEvent: false,
          }),
          now,
        );
        const day = wallTime(when, ZONE).slice(0, 10);
        const isOffered = when >= now;
        const isInDays = day >= "2026-06-02" && day <= "2026-06-04";
        expect(Exit.isSuccess(exit)).toBe(isOffered);
        const [sortie] = await db.select().from(schema.sorties);
        expect(sortie?.startsLocal).toBe(
          isOffered ? wallTime(when, ZONE) : null,
        );
        expect(sortie?.windowStartsOn).toBe(
          isOffered && !isInDays ? day : "2026-06-02",
        );
      }),
      { numRuns: 60 },
    );
  });

  it("refuses a year that is a slip of the finger", async () => {
    const { run } = await outing(both);
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2029, max: 9000 }), async (year) => {
        const exit = await run(
          chooseDate("owner", {
            ...usual.page,
            token: TOKEN,
            startsAt: at(`${String(year)}-06-03T14:30`),
            writeEvent: false,
          }),
        );
        expect(Exit.isFailure(exit)).toBe(true);
      }),
      { numRuns: 20 },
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
        await run(refresh("owner", true));
        await run(
          chooseDate("owner", {
            ...usual.page,
            token: TOKEN,
            startsAt,
            writeEvent: false,
          }),
          NOW + 1000,
        );
        const old = new Set(known.map(keyOf));
        const added = later.filter((each) => !old.has(keyOf(each)));
        world.busy.set("guest", [...known, ...added]);
        await run(refresh("owner", true), NOW + 5000);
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
    await run(refresh("owner", true));
    expect(Exit.isFailure(await run(leaveSortie("owner", TOKEN)))).toBe(true);
    expect(Exit.isSuccess(await run(leaveSortie("guest", TOKEN)))).toBe(true);
    // The first answer may get lost, and the call is then made again.
    expect(Exit.isSuccess(await run(leaveSortie("guest", TOKEN)))).toBe(true);
    expect(await db.select().from(schema.sortieBusyTimes)).toEqual([]);
    expect(valueOf(await run(getPlan(TOKEN, "guest"))).viewer).toBe("visitor");
  });
});
