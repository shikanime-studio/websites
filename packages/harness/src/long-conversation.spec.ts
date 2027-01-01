import type { Reply } from "./model";
import { Deferred, Effect, Fiber, Redacted, Stream } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Conversation from "./conversation";
import { sent } from "./testings/provider";

/** A conversation at a provider, where every word is paid for again each time. */

const model = {
  ...{ provider: "openrouter" as const, model: "maker/new-one" },
  key: Redacted.make("sk-or-v1-something"),
};
const SumUp = "Sum up this conversation";

const isSummary = (body: string) => body.includes(SumUp);

/** Plays the provider, which answers each request by what is in it. */
function provider(answer: (body: string) => Promise<Reply> | Reply | Response) {
  const asked: Array<string> = [];
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const body = await new Request(input, init).text();
    asked.push(body);
    const reply = await answer(body);
    return reply instanceof Response ? reply : sent.openrouter(reply, "c2ln");
  });
  return asked;
}

const converse = (sumsUpAt: number) =>
  Conversation.make({
    ...{ model, instructions: "Edit with care.", tools: [], sumsUpAt },
  });

const askAll = (asks: ReadonlyArray<string>, sumsUpAt: number) =>
  Effect.gen(function* () {
    const { ask } = yield* converse(sumsUpAt);
    return yield* Effect.forEach(asks, (text) =>
      Stream.runCollect(ask({ text, situation: "light 0" })),
    );
  }).pipe(Effect.scoped, Effect.runPromise);

const say = (text: string): Reply => ({ text, calls: [] });
const Long = "x".repeat(4000);
const words = fc.uniqueArray(fc.stringMatching(/^[a-z]{12}$/), {
  ...{ minLength: 2, maxLength: 4 },
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a long conversation", () => {
  it("is summed up before the next ask, and goes on from that", async () => {
    await fc.assert(
      fc.asyncProperty(words, async (asks) => {
        const asked = provider((body) =>
          say(isSummary(body) ? "They like it warm." : Long),
        );
        const events = await askAll(asks, 500);
        // The person sees none of it.
        expect(JSON.stringify(events)).not.toContain("like it warm");
        const own = asked.filter((body) => !isSummary(body));
        expect(own).toHaveLength(asks.length);
        expect(asked).toHaveLength(2 * asks.length - 1);
        for (const [at, body] of own.entries()) {
          expect(body).toContain("Edit with care.");
          expect(body).toContain(asks[at]);
          expect(body).not.toContain(Long);
          expect(body.includes("They like it warm.")).toBe(at > 0);
          for (const before of asks.slice(0, at)) {
            expect(body).not.toContain(before);
          }
        }
      }),
      { numRuns: 15 },
    );
  }, 60_000);

  it("is left alone while it is short", async () => {
    await fc.assert(
      fc.asyncProperty(words, async (asks) => {
        const asked = provider(() => say("Done."));
        await askAll(asks, 60_000);
        expect(asked).toHaveLength(asks.length);
        expect(asked.some(isSummary)).toBe(false);
      }),
      { numRuns: 15 },
    );
  }, 60_000);

  it("goes on with all of it when there is no summary", async () => {
    const headers = { "x-should-retry": "false" };
    await fc.assert(
      fc.asyncProperty(
        words,
        fc.constantFrom(
          () => say(""),
          () => ({ text: "", calls: [{ tool: "light", input: {} }] }),
          () => new Response("{}", { status: 400, headers }),
        ),
        async (asks, none) => {
          const asked = provider((body) =>
            isSummary(body) ? none() : say(Long),
          );
          const events = await askAll(asks, 500);
          expect(events).toHaveLength(asks.length);
          for (const before of asks) expect(asked.at(-1)).toContain(before);
        },
      ),
      { numRuns: 15 },
    );
  }, 60_000);

  it("can be stopped while it is summed up, and nothing is lost", async () => {
    let onAsked = () => {};
    let isHeld = true;
    const asked = provider((body) => {
      if (!isSummary(body)) return say(Long);
      onAsked();
      return isHeld ? new Promise<Reply>(() => {}) : say("Warm.");
    });
    await Effect.gen(function* () {
      const { ask } = yield* converse(500);
      const start = (text: string) =>
        Stream.runDrain(ask({ text, situation: "-" }));
      yield* start("first");
      const begun = yield* Deferred.make<void>();
      onAsked = () => Deferred.doneUnsafe(begun, Effect.void);
      const second = yield* Effect.forkChild(start("second"));
      yield* Deferred.await(begun);
      yield* Fiber.interrupt(second);
      isHeld = false;
      yield* start("third");
    }).pipe(Effect.scoped, Effect.runPromise);
    expect(asked.some((body) => body.includes("second"))).toBe(false);
    expect(asked.filter(isSummary).at(-1)).toContain("first");
    expect(asked.at(-1)).toContain("third");
    expect(asked.at(-1)).toContain("Warm.");
  });
});
