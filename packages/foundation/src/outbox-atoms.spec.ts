import type { StudioUser } from "@shikanime-studio/sdk/session";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { Data, Deferred, Effect, Exit, Layer, Schema } from "effect";
import { KeyValueStore, layerMemory } from "effect/persistence/KeyValueStore";
import * as Atom from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { studioOutbox } from "./outbox-atoms";

class Away extends Data.TaggedError("Away") {}

const people: fc.Arbitrary<StudioUser> = fc.record({
  id: fc.uuid(),
  name: fc.string(),
  email: fc.string(),
  image: fc.constant(null),
});
/** What the server says of who is there, when it says it at all. */
const answers = fc.oneof(people, fc.constantFrom(null, "away" as const));
const changes = fc.array(fc.string(), { minLength: 1, maxLength: 4 });

it("keeps a change for who made it, also before the page knows them", async () => {
  await fc.assert(
    fc.asyncProperty(
      answers,
      changes,
      fc.boolean(),
      fc.boolean(),
      async (answer, made, isLate, isConnected) => {
        const kvs = await Effect.runPromise(
          KeyValueStore.pipe(Effect.provide(layerMemory)),
        );
        const asked = Deferred.makeUnsafe<StudioUser | null, Away>();
        const reply = () =>
          Effect.runPromise(
            answer === "away"
              ? Deferred.fail(asked, new Away())
              : Deferred.succeed(asked, answer),
          );
        const user = answer === "away" ? null : answer;
        const taken: string[] = [];
        const box = studioOutbox({
          runtime: Atom.runtime(Layer.empty),
          schema: Schema.String,
          deliver: (change) =>
            isConnected
              ? Effect.sync(() => taken.push(change))
              : Effect.fail(new Away()),
          refusal: Schema.Never,
          touches: () => [],
          session: {
            userAtom: Atom.make(Deferred.await(asked)),
            whoAsks: Effect.succeed(user?.id ?? null),
          },
          store: Effect.succeed(kvs),
        });
        const registry = AtomRegistry.make();
        const stop = registry.mount(box.performAtom);

        if (!isLate) await reply();
        const outcomes = [];
        for (const change of made) {
          registry.set(box.performAtom, change);
          const outcome = Effect.runPromiseExit(
            AtomRegistry.getResult(registry, box.performAtom, {
              suspendOnWaiting: true,
            }),
          );
          if (isLate && outcomes.length === 0) {
            // Nothing is said to be kept while it could be nobody's.
            await new Promise((resolve) => setTimeout(resolve));
            expect(await Effect.runPromise(kvs.size)).toBe(0);
            await reply();
          }
          outcomes.push(await outcome);
        }

        if (user === null) {
          expect(outcomes).toEqual(
            made.map(() => Exit.fail(new NotSignedIn())),
          );
          expect(await Effect.runPromise(kvs.size)).toBe(0);
          expect(taken).toEqual([]);
        } else {
          const outcome = isConnected ? "sent" : "waiting";
          expect(outcomes).toEqual(made.map(() => Exit.succeed(outcome)));
          const waiting = await Effect.runPromise(
            AtomRegistry.getResult(registry, box.waitingAtom(user.id)),
          );
          expect(waiting.map(({ change }) => change)).toEqual(
            isConnected ? [] : made,
          );
          expect(taken).toEqual(isConnected ? made : []);
        }
        stop();
      },
    ),
  );
});
