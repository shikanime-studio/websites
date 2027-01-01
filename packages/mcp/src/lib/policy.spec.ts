import { Settings } from "@shikanime-studio/std";
import { Duration, Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bridgePolicy } from "./policy";

const seconds = fc.integer({ min: 1, max: 100_000 });

const told = (settings: object) =>
  Effect.runPromise(Settings.decided(settings)(bridgePolicy));

describe("what the program decides", () => {
  it("is what its settings say", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({ greeting: seconds, answer: seconds, message: fc.nat() }),
        async ({ greeting, answer, message }) => {
          const policy = await told({
            STUDIO_GREETING_TIME: `${greeting} seconds`,
            STUDIO_ANSWER_TIME: `${answer} seconds`,
            STUDIO_LARGEST_MESSAGE: String(message + 1),
          });
          expect(Duration.toSeconds(policy.greeting)).toBe(greeting);
          expect(Duration.toSeconds(policy.answer)).toBe(answer);
          expect(policy.message).toBe(message + 1);
        },
      ),
    );
  });

  it("gives a tab longer to answer than to say who it is", async () => {
    const policy = await told({});
    expect(Duration.isGreaterThan(policy.answer, policy.greeting)).toBe(true);
  });
});
