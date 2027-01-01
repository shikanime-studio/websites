// @vitest-environment node
import type { ProfileType } from "@shikanime-studio/foundation/auth/person";
import type { Caller } from "@shikanime-studio/sdk/caller";
import type { SubjectCard } from "@shikanime-studio/sdk/subjects";
import type { NewPlan } from "@shikanime-studio/sorties-sdk/plans";
import { Database } from "@shikanime-studio/platform";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { Subjects } from "@shikanime-studio/sdk/subjects";
import { SubjectAway } from "@shikanime-studio/sorties-sdk/contract";
import * as Plans from "@shikanime-studio/sorties-sdk/plans";
import { Effect, Layer, Option, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { PAGE_POLICY } from "../config";
import { wallTime } from "../planner/zone";
import { daysLeft } from "../subject/subject";
import { answerPlans } from "./plans-server";

const few = { numRuns: 25 };
const DAY = 86_400_000;
const zones = fc.constantFrom("Europe/Paris", "Asia/Tokyo", "America/Lima");

const sorties = fc.record({
  token: fc.stringMatching(/^[a-f0-9]{24}$/),
  title: fc.stringMatching(/^[A-Za-z][a-z ]{0,20}[a-z]$/),
  timezone: zones,
});
const key = fc.stringMatching(/^[a-z]{1,9}-20\d\d$/);

/** From some days ago on, or still to come. */
const card = fc
  .record({
    starts: fc.integer({ min: -9, max: 300 }),
    lasts: fc.integer({ min: 10, max: 40 }),
    place: fc.option(fc.stringMatching(/^[A-Z][a-z]{2,9}$/)),
    timezone: fc.option(zones),
  })
  .map(({ starts, lasts, place, timezone }): SubjectCard => {
    const day = (from: number) =>
      new Date(Date.now() + from * DAY).toISOString().slice(0, 10);
    return {
      ...{ kind: "Convention", title: "Expo", path: "/events/expo" },
      ...{ days: { from: day(starts), to: day(starts + lasts) } },
      ...{ place, timezone, point: null, notes: [], facts: [] },
      pictures: null,
    };
  });

const profileOf = (subject: string): ProfileType => ({
  ...{ sub: subject, name: subject, email: `${subject}@example.com` },
  email_verified: true,
});

/** Sorties with nobody in it yet, which another app asks. */
function studio({
  says = Effect.succeed(Option.none()),
  profile = profileOf,
}: {
  says?: Effect.Effect<Option.Option<SubjectCard>, AppAway>;
  profile?: (subject: string) => ProfileType | null;
} = {}) {
  const db = openDatabase();
  const services = Layer.merge(
    Layer.succeed(Database.Database, db),
    Layer.succeed(Subjects, { card: () => says }),
  );
  const plan = (
    sortie: NewPlan,
    app = "reiya",
    subject: string | null = "ana",
  ) =>
    Effect.flatMap(Plans.Plans, (plans) =>
      plans.plan({ token: "token", sortie }),
    ).pipe(
      Effect.provide(Plans.layer({ site: "https://sorties.test" })),
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answerPlans(new Request(input, init), {
          callerOf: () =>
            Effect.succeed<Caller | null>(
              subject === null ? null : { app, subject, token: "token" },
            ),
          profileOf: ({ subject: who }) => Promise.resolve(profile(who)),
          services,
          policy: PAGE_POLICY,
        }),
      ),
      Effect.result,
      Effect.runPromise,
    );
  return { db, plan };
}

describe("a sortie that another app plans", () => {
  it("is theirs, even if they never came to Sorties", () =>
    fc.assert(
      fc.asyncProperty(sorties, async (sortie) => {
        const { db, plan } = studio();
        const planned = Result.getOrThrow(
          await plan({ ...sortie, about: null }, "fade"),
        );
        expect(planned).toEqual({
          ...{ title: sortie.title, token: sortie.token, peopleCount: 1 },
          ...{ path: `/s/${sortie.token}`, startsLocal: null, place: null },
        });
        const [kept] = await db.select().from(schema.sorties);
        const [person] = await db.select().from(schema.users);
        expect(person?.email).toBe("ana@example.com");
        expect(kept).toMatchObject({
          ...{ ledBy: person?.id, timezone: sortie.timezone },
          windowDays: PAGE_POLICY.usualDays,
        });
      }),
      few,
    ));

  it("is planned once, however often it is sent", () =>
    fc.assert(
      fc.asyncProperty(
        sorties,
        fc.integer({ min: 2, max: 4 }),
        async (sortie, times) => {
          const { db, plan } = studio();
          const answers = [];
          for (let time = 0; time < times; time += 1)
            answers.push(await plan({ ...sortie, about: null }));
          expect(new Set(answers.map((one) => JSON.stringify(one))).size).toBe(
            1,
          );
          expect(await db.select().from(schema.sorties)).toHaveLength(1);
        },
      ),
      few,
    ));

  it("takes the days and the place of what it is about", () =>
    fc.assert(
      fc.asyncProperty(sorties, key, card, async (sortie, about, card) => {
        const { db, plan } = studio({ says: Effect.succeedSome(card) });
        const planned = Result.getOrThrow(await plan({ ...sortie, about }));
        expect(planned.place).toBe(card.place);
        const zone = card.timezone ?? sortie.timezone;
        const today = wallTime(Date.now(), zone).slice(0, 10);
        const [kept] = await db.select().from(schema.sorties);
        expect(kept).toMatchObject({
          ...daysLeft(card, today, PAGE_POLICY),
          ...{ title: sortie.title, timezone: zone },
        });
        const [subject] = await db.select().from(schema.sortieSubjects);
        expect(subject).toMatchObject({ app: "reiya", key: about });
      }),
      few,
    ));

  it("is not planned without what it is about", () =>
    fc.assert(
      fc.asyncProperty(
        sorties,
        key,
        fc.constantFrom(
          Effect.succeed(Option.none()),
          Effect.fail(new AppAway({ cause: "x" })),
        ),
        async (sortie, about, says) => {
          const { db, plan } = studio({ says });
          expect(await plan({ ...sortie, about })).toEqual(
            Result.fail(new SubjectAway({ app: "reiya" })),
          );
          expect(await db.select().from(schema.sorties)).toEqual([]);
        },
      ),
      few,
    ));

  it("is nobody's without a permission, or a name", () =>
    fc.assert(
      fc.asyncProperty(sorties, async (sortie) => {
        const refused = Result.fail(new NotAuthorized());
        const asked = { ...sortie, about: null };
        expect(await studio().plan(asked, "fade", null)).toEqual(refused);
        const { db, plan } = studio({ profile: () => null });
        expect(await plan(asked)).toEqual(refused);
        expect(await db.select().from(schema.sorties)).toEqual([]);
      }),
      few,
    ));
});
