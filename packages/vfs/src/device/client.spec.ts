import type { Unavailable, WriteError } from "../errors";
import type { Vfs } from "../vfs";
import { Effect, Result, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Denied, NotFound } from "../errors";
import { makeMemory } from "../memory";
import { channelPair, isSameBytes, joined } from "../testings/channel";
import { contentsOf } from "../vfs";
import { answerDevice } from "./answer";
import { socketOf } from "./channel";
import { openDevice } from "./client";
import { DeviceAway } from "./contract";

type Place = typeof Vfs.Service;

const name = fc.stringMatching(/^[a-z]{1,8}\.raf$/);
const bytes = fc.oneof(
  fc.uint8Array({ maxLength: 2000 }),
  fc
    .integer({ min: 1, max: 1_500_000 })
    .map((length) => Uint8Array.from({ length }, (_, at) => at * 31)),
);
const folder = fc.uniqueArray(fc.record({ name, bytes }), {
  minLength: 1,
  maxLength: 5,
  selector: (file) => file.name,
});

/** A device that can be away, and another one that knows how to call it. */
const devices = Effect.gen(function* () {
  const there = yield* makeMemory;
  const state = { isAway: false, calls: 0, hangUp: () => {} };
  const dial = Effect.gen(function* () {
    if (state.isAway) return yield* new DeviceAway();
    state.calls += 1;
    const { here, there: end } = channelPair();
    state.hangUp = () => here.close();
    yield* Effect.forkDetach(answerDevice(socketOf(end), there));
    return yield* Effect.acquireRelease(Effect.succeed(here), (channel) =>
      Effect.sync(() => channel.close()),
    );
  });
  const { vfs, reach } = yield* openDevice(dial);
  return { there, here: vfs, reach, state };
});

const fill = (
  place: Place,
  files: typeof folder extends fc.Arbitrary<infer A> ? A : never,
) =>
  Effect.forEach(files, ({ name, bytes }) =>
    place.create({
      folder: place.root,
      name,
      ...contentsOf(new Blob([bytes])),
    }),
  );
const readAll = (place: Place, ...asked: Parameters<Place["read"]>) =>
  Effect.promise(async () => {
    const chunks = await Effect.runPromise(
      Stream.runCollect(place.read(...asked)),
    );
    return joined(chunks);
  });
const run = <A, E>(story: Effect.Effect<A, E>) => Effect.runPromise(story);

describe("another device", () => {
  it("shows the files that it has, and every byte of them", async () => {
    await fc.assert(
      fc.asyncProperty(folder, fc.nat(), fc.nat(), (files, offset, length) =>
        run(
          Effect.scoped(
            Effect.gen(function* () {
              const { there, here, state } = yield* devices;
              const made = yield* fill(there, files);
              expect(yield* here.list(here.root)).toEqual(made);
              yield* Effect.forEach(
                made,
                Effect.fnUntraced(function* ({ id, size }, at) {
                  expect(yield* here.stat(id)).toEqual(made[at]);
                  const whole = files[at]!.bytes;
                  expect(isSameBytes(yield* readAll(here, id), whole)).toBe(
                    true,
                  );
                  const part = {
                    offset: offset % size || 0,
                    length: length % (size + 1),
                  };
                  const cut = whole.slice(
                    part.offset,
                    part.offset + part.length,
                  );
                  expect(isSameBytes(yield* readAll(here, id, part), cut)).toBe(
                    true,
                  );
                }),
                { concurrency: "unbounded" },
              );
              // However much is asked, it is called once.
              expect(state.calls).toBe(1);
            }),
          ),
        ),
      ),
      { numRuns: 20 },
    );
  });

  it("can't be changed from here", async () => {
    await fc.assert(
      fc.asyncProperty(folder, (files) =>
        run(
          Effect.scoped(
            Effect.gen(function* () {
              const { there, here } = yield* devices;
              const [{ id } = { id: "" }] = yield* fill(there, files);
              const before = yield* there.list(there.root);
              const more = { size: 0, bytes: Stream.empty };
              const attempts: readonly Effect.Effect<unknown, WriteError>[] = [
                here.create({ folder: here.root, name: "new.raf", ...more }),
                here.replace(id, more),
                here.makeFolder(here.root, "new"),
                here.remove(id),
              ];
              for (const attempt of attempts) {
                expect(yield* Effect.flip(attempt)).toEqual(new Denied());
              }
              expect(yield* there.list(there.root)).toEqual(before);
            }),
          ),
        ),
      ),
      { numRuns: 20 },
    );
  });

  it("says itself why it does not give a file", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ minLength: 1 }), (id) =>
        run(
          Effect.scoped(
            Effect.gen(function* () {
              const { here } = yield* devices;
              // The only folder of `makeMemory`.
              if (id === "0") return;
              const missing = new NotFound({ id });
              expect(yield* Effect.flip(here.stat(id))).toEqual(missing);
              expect(yield* Effect.flip(here.list(id))).toEqual(missing);
              expect(
                yield* Effect.flip(Stream.runDrain(here.read(id))),
              ).toEqual(missing);
            }),
          ),
        ),
      ),
      { numRuns: 20 },
    );
  });

  it("is called again after it was lost, as soon as something is asked", async () => {
    await fc.assert(
      fc.asyncProperty(
        folder,
        fc.array(fc.constantFrom("lost", "away", "back"), { maxLength: 6 }),
        (files, events) =>
          run(
            Effect.scoped(
              Effect.gen(function* () {
                const { there, here, reach, state } = yield* devices;
                const made = yield* fill(there, files);
                yield* reach;
                for (const event of events) {
                  if (event !== "back") state.hangUp();
                  state.isAway = event === "away";
                  const found = yield* Effect.result(
                    Effect.all([here.list(here.root), here.list(here.root)], {
                      concurrency: "unbounded",
                    }),
                  );
                  if (state.isAway) {
                    expect(yield* Effect.flip(reach)).toEqual(new DeviceAway());
                    expect(Result.getFailure(found)).toMatchObject({
                      value: {
                        _tag: "Unavailable",
                      } satisfies Partial<Unavailable>,
                    });
                  } else {
                    expect(Result.getOrThrow(found)).toEqual([made, made]);
                  }
                }
              }),
            ),
          ),
      ),
      { numRuns: 30 },
    );
  });
});
