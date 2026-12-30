import { Effect } from "effect";
import { make } from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { failedIn, readNow } from "./reading";

const word = fc.stringMatching(/^[A-Z][a-z]{2,10}$/);

describe("why something failed", () => {
  it("is always said, and an app's own words come first", async () => {
    await fc.assert(
      fc.property(word, word, fc.string(), (title, tag, said) => {
        const why = failedIn(title, new Map([[tag, said]]));
        expect(why({ _tag: tag }).message).toBe(said);
        expect(why({ _tag: `${tag}Else` }).message).toContain(title);
        expect(why({ _tag: "NotSignedIn" }).message).toContain(title);
      }),
    );
  });
});

describe("what an atom has", () => {
  it("is waited for, whether it comes or fails", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer(), fc.boolean(), async (value, isThere) => {
        const registry = AtomRegistry.make();
        const atom = make(
          Effect.delay(
            isThere ? Effect.succeed(value) : Effect.fail("gone" as const),
            1,
          ),
        );
        const read = readNow(registry, atom).pipe(
          Effect.orElseSucceed(() => "gone"),
        );
        expect(await Effect.runPromise(read)).toBe(isThere ? value : "gone");
      }),
      { numRuns: 20 },
    );
  });
});
