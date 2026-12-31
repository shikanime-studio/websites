import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  capacityAnswer,
  capacityIn,
  nextDay,
  OutOfCapacity,
} from "./out-of-capacity";

const now = fc.integer({ min: 0, max: Date.UTC(2100, 0) });
const until = fc.option(now);

const ofD1 = fc
  .constantFrom("read", "write")
  .map(
    (what) =>
      `D1_ERROR: Your account has exceeded D1's free tier daily row ${what} limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue.`,
  );

/** Wraps an error as libraries do, some times over. */
const wrapped = (error: Error, how: readonly string[]) =>
  how.reduce<unknown>(
    (cause, message) =>
      Object.assign(new Error(`Failed query: ${message}`), { cause }),
    error,
  );
const wraps = fc.array(fc.string(), { maxLength: 4 });

describe("nextDay", () => {
  it("is the first midnight in UTC that is still to come", async () => {
    await fc.assert(
      fc.property(now, (at) => {
        const next = nextDay(at);
        expect(new Date(next).toISOString()).toMatch(/T00:00:00\.000Z$/);
        expect(next - at).toBeGreaterThan(0);
        expect(next - at).toBeLessThanOrEqual(24 * 60 * 60 * 1000);
      }),
    );
  });
});

describe("capacityIn", () => {
  it("finds a daily limit in whatever it was wrapped, and once it was sent", async () => {
    const sent = Schema.toCodecJson(Schema.Defect());
    await fc.assert(
      fc.property(ofD1, wraps, now, (message, how, at) => {
        const error = wrapped(new Error(message), how);
        const met = new OutOfCapacity({ until: nextDay(at) });
        expect(capacityIn(error, at)).toEqual(met);
        const wire: unknown = JSON.parse(
          JSON.stringify(Schema.encodeUnknownSync(sent)(error)),
        );
        expect(capacityIn(wire, at)).toEqual(met);
      }),
    );
  });

  it("knows its own again as sent, and from its message alone", async () => {
    await fc.assert(
      fc.property(until, now, (ends, at) => {
        const met = new OutOfCapacity({ until: ends });
        const sent: unknown = Schema.encodeSync(OutOfCapacity)(met);
        for (const seen of [met, sent, new Error(met.message)]) {
          expect(capacityIn(seen, at)?.until).toBe(ends);
        }
      }),
    );
  });

  it("does not say when a full database has room again", async () => {
    for (const message of [
      "D1_ERROR: Exceeded maximum DB size.",
      "Your account has exceeded D1's maximum account storage limit, please contact Cloudflare to raise your limit",
    ]) {
      expect(capacityIn(new Error(message), 0)).toEqual(
        new OutOfCapacity({ until: null }),
      );
    }
  });

  it("takes nothing else for it, not even an error that holds itself", async () => {
    await fc.assert(
      fc.property(fc.anything(), fc.string(), now, (thrown, why, at) => {
        expect(capacityIn(thrown, at)).toBeNull();
        const loop = new Error(why);
        loop.cause = loop;
        expect(capacityIn(loop, at)).toBeNull();
      }),
    );
    for (const other of [
      "D1 DB is overloaded. Too many requests queued.",
      "UNIQUE constraint failed: user.email",
    ]) {
      expect(capacityIn(new Error(other), 0)).toBeNull();
    }
  });
});

describe("capacityAnswer", () => {
  it("says it to programs too, with when to come back", async () => {
    await fc.assert(
      fc.asyncProperty(now, async (at) => {
        const met = new OutOfCapacity({ until: nextDay(at) });
        const answer = capacityAnswer(met, at);
        expect(answer.status).toBe(503);
        const wait = Number(answer.headers.get("retry-after"));
        expect(at + wait * 1000).toBeGreaterThanOrEqual(nextDay(at));
        expect(capacityIn(await answer.json(), at)).toEqual(met);
      }),
    );
    const open = capacityAnswer(new OutOfCapacity({ until: null }), 0);
    expect(open.headers.has("retry-after")).toBe(false);
  });
});
