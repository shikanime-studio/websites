import type { LinkedAccount } from "./calendar";
import type { Interval } from "./planner";
import { inspect } from "node:util";
import { Effect, Exit, Fiber, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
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
  googleCalendar({
    api: "https://google.test",
    tokenOf,
    ...usual.calendar,
  }).pipe(
    Layer.provide(
      Layer.succeed(FetchHttpClient.Fetch, ((input, init) =>
        Promise.resolve(
          answer(new Request(input as string, init as RequestInit)),
        )) as typeof fetch),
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
          calendars: {
            primary: { errors: [{ reason: "notFound" }], busy: [] },
          },
        }),
    ],
    ["nothing", () => Promise.reject(new TypeError("offline"))],
  ])("never takes %s for a free day", async (_, answer) => {
    const exit = await Effect.runPromiseExit(
      busy.pipe(Effect.provide(google(answer))),
    );
    expect(Exit.isFailure(exit)).toBe(true);
  });

  /** Every way that Google says no, and what it comes down to. */
  it.each([
    ["insufficientPermissions", "refused"],
    ["ACCESS_TOKEN_SCOPE_INSUFFICIENT", "refused"],
    ["notACalendarUser", "absent"],
    ["accessNotConfigured", "closed"],
    ["SERVICE_DISABLED", "closed"],
    ["rateLimitExceeded", "unreachable"],
  ])("knows what %s comes down to, wherever it stands", (reason, trouble) =>
    fc.assert(
      fc.asyncProperty(
        fc.constantFrom("errors", "details"),
        fc.nat(3),
        async (place, before) => {
          const reasons = [
            ...Array.from({ length: before }).fill({}),
            { reason },
          ];
          const layer = google(() =>
            Response.json({ error: { [place]: reasons } }, { status: 403 }),
          );
          const error = await Effect.runPromise(
            busy.pipe(Effect.provide(layer), Effect.flip),
          );
          expect(error.trouble).toBe(trouble);
        },
      ),
    ),
  );

  it("asks to connect again for a refused token only, whatever Google says", () =>
    fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 400, max: 599 }),
        fc.string(),
        async (status, body) => {
          const error = await Effect.runPromise(
            busy.pipe(
              Effect.provide(google(() => new Response(body, { status }))),
              Effect.flip,
            ),
          );
          expect(error.trouble).toBe(
            status === 401 ? "expired" : "unreachable",
          );
          expect(inspect(error, { depth: null })).not.toContain("Bearer token");
        },
      ),
    ));

  it("fails when the link has expired", async () => {
    const layer = google(
      () => Response.json({}),
      () => Promise.reject(new Error("revoked")),
    );
    const error = await Effect.runPromise(
      busy.pipe(Effect.provide(layer), Effect.flip),
    );
    expect(error.trouble).toBe("expired");
  });

  it("stops waiting for Google after ten seconds", () =>
    Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(Effect.flip(busy));
      yield* TestClock.adjust("10 seconds");
      expect((yield* Fiber.join(fiber)).trouble).toBe("unreachable");
    }).pipe(
      Effect.provide(google(() => new Promise<Response>(() => undefined))),
      Effect.provide(TestClock.layer()),
      Effect.scoped,
      Effect.runPromise,
    ));

  it("writes the event as it is, and has Google invite the guests", async () => {
    const text = fc.string({ unit: "grapheme" });
    const events = fc.record({
      time: intervals.filter((times) => times.length > 0),
      title: text,
      details: text,
      location: text,
      guests: fc.array(fc.emailAddress(), { maxLength: 4 }),
      link: fc.option(fc.webUrl()),
    });
    await fc.assert(
      fc.asyncProperty(events, async ({ time, link, ...event }) => {
        const asked: Request[] = [];
        const layer = google((request) => {
          asked.push(request);
          return Response.json({
            id: "event",
            ...(link && { htmlLink: link }),
          });
        });
        const { startsAt, endsAt } = time[0]!;
        const made = await Effect.runPromise(
          Effect.gen(function* () {
            return yield* (yield* Calendar).create(account, {
              ...event,
              startsAt,
              endsAt,
              timeZone: "Europe/Paris",
            });
          }).pipe(Effect.provide(layer)),
        );
        expect(made).toEqual({ id: "event", link });
        expect(asked).toHaveLength(1);
        expect(asked[0]?.url).toContain("sendUpdates=all");
        expect(await asked[0]?.json()).toEqual({
          summary: event.title,
          description: event.details,
          location: event.location,
          start: {
            dateTime: new Date(startsAt).toISOString(),
            timeZone: "Europe/Paris",
          },
          end: {
            dateTime: new Date(endsAt).toISOString(),
            timeZone: "Europe/Paris",
          },
          attendees: event.guests.map((email) => ({ email })),
        });
      }),
      { numRuns: 30 },
    );
  });
});
