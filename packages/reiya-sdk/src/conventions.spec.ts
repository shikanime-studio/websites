import type { Convention } from "./conventions";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Exit, Option } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ConventionRpcs,
  Conventions,
  layer,
  readDay,
  readSlug,
} from "./conventions";

const slug = fc
  .array(fc.stringMatching(/^[a-z0-9]{1,8}$/), { minLength: 1, maxLength: 5 })
  .map((words) => words.join("-"));

const day = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

const days = fc
  .tuple(day, day)
  .map(([one, other]) =>
    one < other ? { from: one, to: other } : { from: other, to: one },
  );

const convention: fc.Arbitrary<Convention> = fc.record({
  slug,
  name: fc.stringMatching(/^[A-Z][a-z ]{0,150}[a-z]$/),
  days: fc.option(days),
  place: fc.option(fc.stringMatching(/^[A-Z][a-z]{1,40}$/)),
  timezone: fc.option(fc.constantFrom("Asia/Tokyo", "America/Los_Angeles")),
  point: fc.option(
    fc.record({
      lat: fc.integer({ min: -90, max: 90 }),
      lng: fc.integer({ min: -180, max: 180 }),
    }),
  ),
  booths: fc.array(
    fc.record({ id: fc.uuid(), name: fc.string(), itemCount: fc.nat() }),
  ),
  merch: fc.array(
    fc.record({
      id: fc.uuid(),
      title: fc.string(),
      images: fc.array(fc.record({ src: fc.webUrl() })),
    }),
  ),
});

describe("readSlug", () => {
  it("takes the names that Reiya gives, and nothing else", async () => {
    await fc.assert(
      fc.property(slug, (text) => {
        expect(readSlug(text)).toEqual(Option.some(text));
      }),
    );
    await fc.assert(
      fc.property(fc.anything(), (value) => {
        const name = Option.getOrNull(readSlug(value));
        expect(name === null || encodeURIComponent(name) === value).toBe(true);
      }),
    );
  });
});

const moment = fc
  .date({
    min: new Date("0001-01-01T00:00:00Z"),
    max: new Date("9999-12-31T23:59:59Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString());

describe("readDay", () => {
  it("gives a day that reads as itself", async () => {
    await fc.assert(
      fc.property(moment, (text) => {
        const day = readDay(text);
        expect(day).toBe(text.slice(0, 10));
        expect(readDay(day ?? "")).toBe(day);
      }),
    );
  });

  it("never throws, whatever the row holds", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        expect(readDay(text) ?? "0000-00-00").toMatch(/^\d{4}-\d\d-\d\d$/);
      }),
    );
  });
});

/** Asks for a convention where the requests are answered like this. */
const find = (send: typeof fetch) =>
  Effect.runPromiseExit(
    Effect.flatMap(Conventions, ({ find }) => find("any")).pipe(
      Effect.provide(layer({ site: "https://reiya.test" })),
      Effect.provideService(FetchHttpClient.Fetch, send),
    ),
  );

describe("the conventions of Reiya", () => {
  it("are found, or not, without saying who asks", async () => {
    await fc.assert(
      fc.asyncProperty(fc.option(convention), async (known) => {
        const asked: (string | null)[] = [];
        const handlers = ConventionRpcs.toLayer({
          getConvention: () => Effect.succeed(known),
        });
        const exit = await find((input, init) => {
          const request = new Request(input, init);
          asked.push(request.headers.get("authorization"));
          return answerRpc(ConventionRpcs, handlers, request);
        });
        expect(exit).toEqual(Exit.succeed(Option.fromNullOr(known)));
        expect(asked).toEqual([null]);
      }),
      { numRuns: 25 },
    );
  });

  /** An answer that no schema has seen. */
  const say =
    (value: unknown): typeof fetch =>
    async (input, init) => {
      const [asked] = [
        JSON.parse(await new Request(input, init).text()),
      ].flat();
      return Response.json([
        {
          _tag: "Exit",
          requestId: asked.id,
          exit: { _tag: "Success", value },
        },
      ]);
    };

  it("may say more than other apps read", async () => {
    await fc.assert(
      fc.asyncProperty(convention, async (known) => {
        expect(await find(say({ ...known, more: true }))).toEqual(
          Exit.succeed(Option.some(known)),
        );
      }),
      { numRuns: 25 },
    );
  });

  it("are not taken when they are none, or when Reiya is away", async () => {
    const wrong = fc.constantFrom(
      { slug: "Not a name" },
      { days: { from: "soon", to: "later" } },
      { point: { lat: 91, lng: 0 } },
      { merch: [{ id: "1", title: "", images: [{ src: "javascript:1" }] }] },
    );
    const answer = fc.oneof(
      fc
        .tuple(convention, wrong)
        .map(([known, not]) => say({ ...known, ...not })),
      fc.constant<typeof fetch>(() => Promise.reject(new TypeError("offline"))),
      fc.constant<typeof fetch>(() =>
        Promise.resolve(new Response("", { status: 503 })),
      ),
    );
    await fc.assert(
      fc.asyncProperty(answer, async (send) => {
        const error = Exit.findErrorOption(await find(send));
        expect(Option.getOrNull(error)).toBeInstanceOf(AppAway);
      }),
      { numRuns: 25 },
    );
  });
});
