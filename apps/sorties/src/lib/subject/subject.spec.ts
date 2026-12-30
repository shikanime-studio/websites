import type {
  Subject,
  SubjectCard,
} from "@shikanime-studio/app/access/subjects";
import {
  MostFacts,
  MostPictures,
  SubjectRpcs,
} from "@shikanime-studio/app/access/subjects";
import { answerRpc } from "@shikanime-studio/app/rpc-server";
import { Effect, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { EMPTY_SORTIE, SortieDraftSchema } from "../draft";
import { NewSortie, read } from "../inputs";
import { MAX_WINDOW_DAYS } from "../planner/planner";
import { dateRange } from "../planner/zone";
import { readDraft } from "../sortie/request";
import { daysLeft, draftFor, isOver, Subjects, subjectsAt } from "./subject";

const subject: fc.Arbitrary<Subject> = fc.record({
  app: fc.constant("reiya"),
  key: fc.uuid(),
});

const day = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

const days = fc
  .tuple(day, fc.integer({ min: 1, max: 60 }))
  .map(([from, count]) => ({
    from,
    to: dateRange(from, count).at(-1) ?? from,
  }));

const card: fc.Arbitrary<SubjectCard> = fc.record({
  kind: fc.string(),
  title: fc.stringMatching(/^[A-Z][a-z ]{0,150}[a-z]$/),
  path: fc.uuid().map((key) => `/events/${key}`),
  days: fc.option(days),
  place: fc.option(fc.stringMatching(/^[A-Z][a-z]{1,40}$/)),
  timezone: fc.option(fc.constantFrom("Asia/Tokyo", "America/Los_Angeles")),
  point: fc.option(
    fc.record({
      lat: fc.integer({ min: -90, max: 90 }),
      lng: fc.integer({ min: -180, max: 180 }),
    }),
  ),
  notes: fc.array(fc.string()),
  facts: fc.array(fc.record({ label: fc.string(), value: fc.string() }), {
    maxLength: MostFacts,
  }),
  pictures: fc.option(
    fc.record({
      label: fc.string(),
      items: fc.array(
        fc.record({ title: fc.string(), image: fc.option(fc.webUrl()) }),
        { maxLength: MostPictures },
      ),
    }),
  ),
});

describe("daysLeft", () => {
  it("only asks for days that are open and to come", async () => {
    await fc.assert(
      fc.property(days, day, (open, today) => {
        const left = daysLeft({ days: open }, today);
        expect(left === null).toBe(isOver({ days: open }, today));
        if (left === null) return;
        const asked = dateRange(left.windowStart, left.windowDays);
        expect(left.windowDays).toBeGreaterThan(0);
        expect(left.windowDays).toBeLessThanOrEqual(MAX_WINDOW_DAYS);
        for (const date of asked) {
          expect(date >= open.from && date <= open.to && date >= today).toBe(
            true,
          );
        }
      }),
    );
  });
});

describe("draftFor", () => {
  const fallback = {
    windowStart: "2027-01-01",
    windowDays: 14,
    durationMinutes: 120,
  };

  it("makes a sortie that can be sent as it is", async () => {
    await fc.assert(
      fc.property(subject, card, day, (about, known, today) => {
        const draft = { ...EMPTY_SORTIE, ...draftFor(about, known, today) };
        expect(Schema.is(SortieDraftSchema)(draft)).toBe(true);
        const asked = readDraft(draft, draft.days ?? fallback, "Europe/Paris");
        const taken = read(
          NewSortie,
          asked._tag === "Success" && asked.success,
        );
        expect(taken).toMatchObject({
          kind: "outing",
          subjects: [about],
          locationName: known.place ?? "",
          timezone: known.timezone ?? "Europe/Paris",
        });
      }),
    );
  });

  it("leaves alone what a card knows nothing of", async () => {
    await fc.assert(
      fc.property(
        subject,
        card,
        day,
        fc.string(),
        (about, known, today, typed) => {
          const before = { ...EMPTY_SORTIE, guests: typed, description: typed };
          const { guests, description } = {
            ...before,
            ...draftFor(about, known, today),
          };
          expect({ guests, description }).toEqual({
            guests: typed,
            description: typed,
          });
        },
      ),
    );
  });
});

describe("subjectsAt", () => {
  const site = "https://reiya.test";

  /** What Sorties understands when the other app answers like this. */
  const hear = (
    about: Subject,
    language: string,
    answer: (request: Request) => Promise<Response>,
  ) =>
    Effect.flatMap(Subjects, (subjects) => subjects.card(about, language)).pipe(
      Effect.provide(subjectsAt({ reiya: site })),
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answer(new Request(input, init)),
      ),
      Effect.match({
        onFailure: ({ _tag }) => _tag,
        onSuccess: (found) => found,
      }),
      Effect.runPromise,
    );

  it("asks the app for the card in the language of the reader", async () => {
    await fc.assert(
      fc.asyncProperty(
        subject,
        fc.constantFrom("en", "fr-CA", "ja"),
        fc.option(card),
        async (about, language, known) => {
          const asked: unknown[] = [];
          const heard = await hear(about, language, (request) => {
            // Anyone may read a card, so nobody is named.
            expect(request.headers.has("authorization")).toBe(false);
            expect(new URL(request.url).origin).toBe(site);
            const handlers = SubjectRpcs.toLayer({
              card: (payload) => {
                asked.push(payload);
                return Effect.succeed(known);
              },
            });
            return answerRpc(SubjectRpcs, handlers, request);
          });
          expect(asked).toEqual([{ key: about.key, language }]);
          expect(heard).toEqual(known);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("does not take what is no card, nor wait for an app that is away", async () => {
    await fc.assert(
      fc.asyncProperty(
        subject,
        card,
        fc.constantFrom(
          { path: "https://elsewhere.test" },
          { days: { from: "soon", to: "later" } },
          { point: { lat: 91, lng: 0 } },
          { notes: null },
        ),
        async (about, known, wrong) => {
          const heard = await hear(about, "en", async (request) => {
            const [asked] = [JSON.parse(await request.text())].flat();
            return Response.json([
              {
                _tag: "Exit",
                requestId: asked.id,
                exit: { _tag: "Success", value: { ...known, ...wrong } },
              },
            ]);
          });
          expect(heard).toBe("SubjectAway");
        },
      ),
      { numRuns: 25 },
    );
    await fc.assert(
      fc.asyncProperty(
        subject,
        fc.constantFrom(404, 500, 503),
        async (about, status) => {
          const heard = await hear(about, "en", () =>
            Promise.resolve(new Response("", { status })),
          );
          expect(heard).toBe("SubjectAway");
        },
      ),
      { numRuns: 25 },
    );
  });
});
