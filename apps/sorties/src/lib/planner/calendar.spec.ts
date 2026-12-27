import type { LinkedAccount } from "./calendar";
import type { Interval } from "./planner";
import { Effect, Exit, Fiber, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Calendar, googleCalendar } from "./calendar";

const account: LinkedAccount = { id: "account", userId: "user" };
const span: Interval = {
  startsAt: Date.parse("2026-06-01T00:00:00Z"),
  endsAt: Date.parse("2026-06-15T00:00:00Z"),
};
const intervals = fc.array(
  fc
    .tuple(fc.nat(1_000_000), fc.integer({ min: 1, max: 10_000 }))
    .map(([start, length]) => ({
      startsAt: span.startsAt + start * 1000,
      endsAt: span.startsAt + (start + length) * 1000,
    })),
);

/** Google, as far as the calendar can tell. */
const google = (
  answer: (request: Request) => Response | Promise<Response>,
  tokenOf = () => Promise.resolve("token"),
) =>
  googleCalendar({ api: "https://google.test", tokenOf }).pipe(
    Layer.provide(
      Layer.succeed(FetchHttpClient.Fetch, ((input, init) =>
        Promise.resolve(answer(new Request(input as string, init as RequestInit)))) as typeof fetch),
    ),
  );

const busy = Effect.gen(function* () {
  return yield* (yield* Calendar).busy(account, span);
});

describe("googleCalendar", () => {
  it("gives back the busy times that Google gives, whatever they are", () =>
    fc.assert(
      fc.asyncProperty(intervals, async (times) => {
        const asked: Request[] = [];
        const layer = google((request) => {
          asked.push(request);
          return Response.json({
            calendars: {
              primary: {
                busy: times.map(({ startsAt, endsAt }) => ({
                  start: new Date(startsAt).toISOString(),
                  end: new Date(endsAt).toISOString(),
                })),
              },
            },
          });
        });
        expect(
          await Effect.runPromise(busy.pipe(Effect.provide(layer))),
        ).toEqual(times);
        expect(asked).toHaveLength(1);
        expect(asked[0]?.url).toBe("https://google.test/calendar/v3/freeBusy");
        expect(asked[0]?.headers.get("authorization")).toBe("Bearer token");
        expect(await asked[0]?.json()).toEqual({
          timeMin: new Date(span.startsAt).toISOString(),
          timeMax: new Date(span.endsAt).toISOString(),
          items: [{ id: "primary" }],
        });
      }),
      { numRuns: 30 },
    ));

  it.each([
    ["an error", () => new Response("{}", { status: 401 })],
    ["something else", () => Response.json({ hello: "there" })],
    [
      "a calendar it could not read",
      () =>
        Response.json({
          calendars: { primary: { errors: [{ reason: "notFound" }], busy: [] } },
        }),
    ],
    ["nothing", () => Promise.reject(new TypeError("offline"))],
  ])("never takes %s for a free day", async (_, answer) => {
    const exit = await Effect.runPromiseExit(
      busy.pipe(Effect.provide(google(answer))),
    );
    expect(Exit.isFailure(exit)).toBe(true);
  });

  it("fails when the link has expired", async () => {
    const layer = google(
      () => Response.json({}),
      () => Promise.reject(new Error("revoked")),
    );
    const error = await Effect.runPromise(
      busy.pipe(Effect.provide(layer), Effect.flip),
    );
    expect(error._tag).toBe("CalendarUnavailable");
  });

  it("stops waiting for Google after ten seconds", () =>
    Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(Effect.flip(busy));
      yield* TestClock.adjust("10 seconds");
      expect((yield* Fiber.join(fiber))._tag).toBe("CalendarUnavailable");
    }).pipe(
      Effect.provide(google(() => new Promise<Response>(() => undefined))),
      Effect.provide(TestClock.layer()),
      Effect.scoped,
      Effect.runPromise,
    ));

  it("writes the event with its guests, and has Google invite them", async () => {
    let written: unknown;
    let url = "";
    const layer = google(async (request) => {
      url = request.url;
      written = await request.json();
      return Response.json({ id: "event" });
    });
    const event = await Effect.runPromise(
      Effect.gen(function* () {
        return yield* (yield* Calendar).create(account, {
          startsAt: span.startsAt,
          endsAt: span.startsAt + 3_600_000,
          title: "Picnic",
          details: "Bring a hat",
          location: "The river",
          timeZone: "Europe/Paris",
          guests: ["ren@example.com"],
        });
      }).pipe(Effect.provide(layer)),
    );
    expect(event).toEqual({ id: "event", link: null });
    expect(url).toContain("sendUpdates=all");
    expect(written).toMatchObject({
      summary: "Picnic",
      start: { dateTime: "2026-06-01T00:00:00.000Z" },
      attendees: [{ email: "ren@example.com" }],
    });
  });
});
