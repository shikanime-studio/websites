import type { Subject, SubjectApp, SubjectCard } from "./subjects";
import { Effect, Option, Schema, Struct } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { answerRpc } from "./rpc-server";
import {
  layer,
  MostFacts,
  MostPictures,
  readSubject,
  subjectApps,
  SubjectCardSchema,
  SubjectRpcs,
  Subjects,
  subjectText,
} from "./subjects";

const apps: SubjectApp[] = Struct.keys(subjectApps);
const key = fc
  .array(fc.stringMatching(/^[a-z0-9]{1,8}$/), { minLength: 1, maxLength: 8 })
  .map((parts) => parts.join("-"));
const subject: fc.Arbitrary<Subject> = fc.record({
  app: fc.constantFrom(...apps),
  key: fc.oneof(key, fc.uuid()),
});

describe("a subject in an address", () => {
  it("comes back as it was written", async () => {
    await fc.assert(
      fc.property(subject, (about) => {
        const text = subjectText(about);
        expect(readSubject(text)).toEqual(about);
        // Its address is as easy to read as the page of the thing.
        expect(encodeURIComponent(text)).toBe(text.replaceAll(":", "%3A"));
      }),
    );
  });

  it("is nothing when it is anything else", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.anything(), fc.string()), (value) => {
        const about = readSubject(value);
        expect(about === null || subjectText(about) === value).toBe(true);
      }),
    );
    await fc.assert(
      fc.property(fc.stringMatching(/^[a-z]{1,8}$/), key, (app, name) => {
        fc.pre(!Object.hasOwn(subjectApps, app));
        expect(readSubject(`${app}:${name}`)).toBeNull();
      }),
    );
  });
});

describe("the card of a subject", () => {
  const isCard = Schema.is(SubjectCardSchema);
  const card = {
    kind: "Convention",
    title: "",
    path: "/",
    days: null,
    timezone: null,
    place: null,
    point: null,
    notes: [],
    facts: [],
    pictures: null,
  };

  it("only leads to a page of its own app", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.webPath(), fc.webUrl(), fc.string()),
        fc.constantFrom("", "/", "//", "/\\", "javascript:"),
        (end, start) => {
          const path = `${start}${end}`;
          if (!isCard({ ...card, path })) return;
          const site = "https://reiya.test";
          expect(new URL(path, site).origin).toBe(site);
        },
      ),
    );
    await fc.assert(
      fc.property(key, (name) => {
        expect(isCard({ ...card, path: `/events/${name}` })).toBe(true);
      }),
    );
  });

  it("only has pictures of the web, and days and zones that exist", async () => {
    await fc.assert(
      fc.property(fc.webUrl(), fc.string(), (address, text) => {
        const withPicture = (image: string) => ({
          ...card,
          pictures: { label: "", items: [{ title: "", image }] },
        });
        expect(isCard(withPicture(address))).toBe(true);
        expect(isCard(withPicture(`javascript:${text}`))).toBe(false);
        expect(isCard({ ...card, timezone: `Nowhere/${text}` })).toBe(false);
        expect(
          isCard({ ...card, days: { from: text, to: "2027-02-30" } }),
        ).toBe(false);
      }),
    );
  });
});

const day = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

const days = fc.record({ from: day, to: day });

const cards: fc.Arbitrary<SubjectCard> = fc.record({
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

describe("subjects", () => {
  const site = "https://reiya.test";

  /** What the asker understands when the other app answers like this. */
  const hear = (
    about: Subject,
    language: string,
    answer: (request: Request) => Promise<Response>,
  ) =>
    Effect.flatMap(Subjects, (subjects) => subjects.card(about, language)).pipe(
      Effect.provide(layer({ reiya: site })),
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answer(new Request(input, init)),
      ),
      Effect.match({
        onFailure: ({ _tag }) => _tag,
        onSuccess: Option.getOrNull,
      }),
      Effect.runPromise,
    );

  it("asks the app for the card in the language of the reader", async () => {
    await fc.assert(
      fc.asyncProperty(
        subject,
        fc.constantFrom("en", "fr-CA", "ja"),
        fc.option(cards),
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
        cards,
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
          expect(heard).toBe("AppAway");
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
          expect(heard).toBe("AppAway");
        },
      ),
      { numRuns: 25 },
    );
  });
});
