import type { StudioUser } from "@shikanime-studio/sdk/session";
import * as Copies from "@shikanime-studio/sdk/copies";
import { Data, Effect, Option, Schema } from "effect";
import { KeyValueStore, layerMemory } from "effect/persistence/KeyValueStore";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { knownUser } from "./known-user";

class Away extends Data.TaggedError("Away") {}

const people: fc.Arbitrary<StudioUser> = fc.record({
  // Few, so that the same person often comes back.
  id: fc.constantFrom("a", "b", "c"),
  name: fc.string(),
  email: fc.string(),
  image: fc.option(fc.string()),
});
const answers = fc.array(
  fc.oneof(people, fc.constant(null), fc.constant("away" as const)),
  {
    minLength: 1,
    maxLength: 8,
  },
);

beforeEach(() => {
  vi.stubGlobal("window", {});
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("goes by the server, else by who was there last, and keeps nothing for another", async () => {
  await fc.assert(
    fc.asyncProperty(answers, async (visits) => {
      const store = await Effect.runPromise(
        KeyValueStore.pipe(Effect.provide(layerMemory)),
      );
      // What the device has takes a moment too, maybe longer than the server.
      const copies = Copies.make(Effect.delay(Effect.succeed(store), 1));
      const note = copies.of(["note"], Schema.String);
      let last: StudioUser | null = null;
      for (const answer of visits) {
        const known = knownUser({
          copies,
          ask:
            answer === "away"
              ? Effect.fail(new Away())
              : Effect.succeed(answer),
          userOf: (user: StudioUser) => user,
        });
        const before: StudioUser | null = last;
        if (answer !== "away") last = answer;

        expect(await known.isSignedIn()).toBe(last !== null);
        const registry = AtomRegistry.make();
        const seen: string[] = [];
        const stop = registry.subscribe(
          known.userAtom,
          ({ _tag }) => {
            seen.push(_tag);
          },
          { immediate: true },
        );
        await vi.waitFor(
          () => {
            const shown = registry.get(known.userAtom);
            if (last === null && answer === "away") {
              expect(shown._tag).toBe("Failure");
            } else {
              expect(shown).toMatchObject({ _tag: "Success", value: last });
            }
          },
          { interval: 1 },
        );
        stop();
        // Not for a moment is someone who is known taken for nobody.
        if (last !== null) expect(seen).not.toContain("Failure");

        const mine = await Effect.runPromise(note.read);
        const isSamePerson = before !== null && before.id === last?.id;
        if (before !== null) expect(Option.isSome(mine)).toBe(isSamePerson);
        // What the app then keeps for who is there now.
        if (last) await Effect.runPromise(note.write(last.id));
        else await Effect.runPromise(note.forget);
      }
    }),
    { numRuns: 60 },
  );
});
