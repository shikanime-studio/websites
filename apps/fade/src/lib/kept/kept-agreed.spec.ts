import type { AgreedChange } from "./kept-agreed";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { agreedOf, withAgreed } from "./kept-agreed";

const key = fc.constantFrom("a", "b", "c");
const person = fc.constantFrom("aiko", "ren");
const change: fc.Arbitrary<AgreedChange> = fc.oneof(
  fc.record({ _tag: fc.constant("person"), person }),
  fc.record({ _tag: fc.constant("agree"), key, digest: fc.string() }),
  fc.record({
    _tag: fc.constantFrom("forget", "sync", "apart", "deleted"),
    key,
  }),
);
const nobody = { person: null, of: {} };

describe("what a browser and Boites agreed on", () => {
  it("changes only for who was signed in last", async () => {
    await fc.assert(
      fc.property(fc.array(change), change, (before, last) => {
        const kept = before.reduce(withAgreed, nobody);
        const now = withAgreed(kept, last);
        for (const one of Object.keys({ ...kept.of, ...now.of }))
          if (one !== kept.person) expect(now.of[one]).toBe(kept.of[one]);
      }),
    );
  });

  it("syncs nothing that nobody asked for", async () => {
    await fc.assert(
      fc.property(fc.array(change), key, person, (changes, key, person) => {
        const asked = changes.filter(
          (one) => one._tag !== "sync" && one._tag !== "agree",
        );
        const kept = asked.reduce(withAgreed, nobody);
        expect(agreedOf(kept, person).has(key)).toBe(false);
      }),
    );
  });

  it("tells Boites only of what it has", async () => {
    await fc.assert(
      fc.property(
        fc.array(change),
        key,
        fc.constantFrom("apart" as const, "deleted" as const),
        (changes, key, _tag) => {
          const kept = changes.reduce(withAgreed, nobody);
          const before = agreedOf(kept, kept.person).get(key);
          const now = withAgreed(kept, { _tag, key });
          expect(agreedOf(now, now.person).get(key)).toEqual(
            before?.digest === undefined
              ? undefined
              : { digest: before.digest, since: _tag },
          );
        },
      ),
    );
  });

  it("syncs one again that was to be left apart", async () => {
    await fc.assert(
      fc.property(fc.array(change), key, (changes, key) => {
        const kept = changes.reduce(withAgreed, nobody);
        const apart = withAgreed(kept, { _tag: "apart", key });
        const now = withAgreed(apart, { _tag: "sync", key });
        if (now.person === null) return;
        const again = agreedOf(now, now.person).get(key);
        expect(again).toBeDefined();
        expect(again?.since).toBeUndefined();
      }),
    );
  });
});
