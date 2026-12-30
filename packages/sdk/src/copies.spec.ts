import { Data, Effect, Option, Schema, Stream } from "effect";
import {
  KeyValueStore,
  layerMemory,
  make,
} from "effect/persistence/KeyValueStore";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Copies from "./copies";

class Away extends Data.TaggedError("Away") {}
class Refused extends Data.TaggedError("Refused") {}
const away = (error: Away | Refused) => error._tag === "Away";

const Thing = Schema.Struct({ name: Schema.String, at: Schema.Date });
const thing = fc.record({
  name: fc.string(),
  at: fc.date({ noInvalidDate: true }),
});
type ThingValue = (typeof Thing)["Type"];
type Reply = Away | Refused | ThingValue;
const reply: fc.Arbitrary<Reply> = fc.oneof(
  thing,
  fc.constant(new Away()),
  fc.constant(new Refused()),
);
const key = fc.array(fc.string(), { minLength: 1, maxLength: 3 });

const ask = (answer: Reply) =>
  answer instanceof Away || answer instanceof Refused
    ? Effect.fail(answer)
    : Effect.succeed(answer);

/** Copies in a new memory. */
const withCopies = <A>(use: (copies: Copies.Copies) => Effect.Effect<A>) =>
  Effect.runPromise(
    Effect.flatMap(KeyValueStore, (store) =>
      use(Copies.make(Effect.succeed(store))),
    ).pipe(Effect.provide(layerMemory)),
  );

describe("a copy", () => {
  it("is what was written last, and nobody else's", async () => {
    await fc.assert(
      fc.asyncProperty(key, key, thing, thing, async (one, other, a, b) => {
        fc.pre(JSON.stringify(one) !== JSON.stringify(other));
        await withCopies((copies) =>
          Effect.gen(function* () {
            const copy = copies.of(one, Thing);
            yield* copy.write(a);
            yield* copies.of(other, Thing).write(b);
            expect(yield* copy.read).toEqual(Option.some(a));
            yield* copy.write(b);
            expect(yield* copy.read).toEqual(Option.some(b));
            yield* copy.forget;
            expect(yield* copy.read).toEqual(Option.none());
            yield* copies.forgetAll;
            expect(yield* copies.of(other, Thing).read).toEqual(Option.none());
          }),
        );
      }),
    );
  });

  it("is none when it has another shape than the app now reads", async () => {
    await fc.assert(
      fc.asyncProperty(key, thing, async (name, value) => {
        const Other = Schema.Struct({ name: Schema.Number });
        const read = await withCopies((copies) =>
          Effect.andThen(
            copies.of(name, Thing).write(value),
            copies.of(name, Other).read,
          ),
        );
        expect(read).toEqual(Option.none());
      }),
    );
  });

  it("never stops an app, even when nothing can be kept", async () => {
    const broken = Effect.die("There is no storage.");
    const refusing = Effect.succeed(
      make({
        get: () => broken,
        getUint8Array: () => broken,
        set: () => broken,
        remove: () => broken,
        clear: broken,
        size: broken,
        keys: broken,
      }),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(broken, refusing),
        key,
        thing,
        async (store, name, value) => {
          const copies = Copies.make(store);
          const copy = copies.of(name, Thing);
          const shown = await Effect.runPromise(
            Effect.andThen(
              copies.forgetAll,
              Stream.runCollect(
                Copies.deviceFirst({ copy, ask: ask(value), away }),
              ),
            ),
          );
          expect(shown).toEqual([value]);
        },
      ),
    );
  });
});

describe("a page that reads something", () => {
  /** What a page shows over some visits, by the rules it should follow. */
  const visits = fc.array(reply, { minLength: 1, maxLength: 6 });

  it("shows its copy, then the answer, which always wins", async () => {
    await fc.assert(
      fc.asyncProperty(visits, async (replies) => {
        await withCopies((copies) =>
          Effect.gen(function* () {
            const copy = copies.of(["thing"], Thing);
            let kept: ThingValue | undefined;
            for (const answer of replies) {
              const seen: ThingValue[] = [];
              const failure = yield* Copies.deviceFirst({
                copy,
                ask: ask(answer),
                away,
              }).pipe(
                Stream.runForEach((value) =>
                  Effect.sync(() => {
                    seen.push(value);
                  }),
                ),
                Effect.match({
                  onFailure: (error) => error,
                  onSuccess: () => undefined,
                }),
              );
              const before = kept === undefined ? [] : [kept];
              if (answer instanceof Refused) {
                kept = undefined;
                expect(seen).toEqual(before);
                expect(failure).toBe(answer);
              } else if (answer instanceof Away) {
                expect(seen).toEqual(before);
                // It only matters to who has nothing to look at.
                expect(failure).toBe(kept === undefined ? answer : undefined);
              } else {
                kept = answer;
                expect(seen).toEqual([...before, answer]);
                expect(failure).toBeUndefined();
              }
              expect(yield* copy.read).toEqual(Option.fromUndefinedOr(kept));
            }
          }),
        );
      }),
    );
  });

  it("gets one of both in a loader: the answer, else the copy", async () => {
    await fc.assert(
      fc.asyncProperty(fc.option(thing), reply, async (before, answer) => {
        await withCopies((copies) =>
          Effect.gen(function* () {
            const copy = copies.of(["thing"], Thing);
            if (before) yield* copy.write(before);
            const given = yield* Copies.deviceLast({
              copy,
              ask: ask(answer),
              away,
            }).pipe(Effect.match({ onFailure: (e) => e, onSuccess: (a) => a }));
            expect(given).toEqual(
              answer instanceof Away && before ? before : answer,
            );
          }),
        );
      }),
    );
  });
});
