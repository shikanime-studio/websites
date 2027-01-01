import type * as Messages from "./messages";
import type { FromCamera } from "./page";
import type { TestCamera } from "./testings/camera";
import { Effect, Exit, Queue, Scope, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shoot } from "./page";
import { makeCamera } from "./testings/camera";
import { layerPage, secret, withCompanion } from "./testings/companion";

/** Both ends over a real WebSocket, with cameras that speak PTP. */

const largest = 100_000;
const model = "Fujifilm X-T5";
const other = "Sony ILCE-7CM2";
const names = fc.uniqueArray(fc.stringMatching(/^DSCF\d{4}\.(?:JPG|RAF)$/), {
  minLength: 1,
  maxLength: 4,
});
const contents = fc.uint8Array({ maxLength: 4000, size: "max" });

const found = (...cameras: ReadonlyArray<Messages.Plugged>) => ({
  ...{ _tag: "found", cameras },
});

/** A page that listens, and what it hears one after the other. */
const listen = Effect.fnUntraced(function* (port: number) {
  const heard = yield* Queue.unbounded<FromCamera>();
  yield* shoot({ port, secret, largest }).pipe(
    Stream.runForEach((one) => Queue.offer(heard, one)),
    Effect.provide(layerPage()),
    Effect.forkScoped,
  );
  const state = Effect.gen(function* () {
    const one = yield* Queue.take(heard);
    return one._tag === "State" ? one.state : one.name;
  });
  /** The next photo, whatever else is said before it. */
  const photo = Effect.gen(function* () {
    while (true) {
      const one = yield* Queue.take(heard);
      if (one._tag === "Photo") return one;
    }
  });
  /** So many are there. From then on, no photo that is taken is missed. */
  const ready = (count = 1) =>
    Effect.repeat(Queue.take(heard), {
      until: (one) =>
        one._tag === "State" &&
        one.state._tag === "found" &&
        one.state.cameras.length === count,
    });
  return { state, photo, ready };
});

const withCamera = async (
  use: (port: number, camera: TestCamera) => Effect.Effect<void, unknown>,
) => {
  const camera = await makeCamera();
  return withCompanion([], (port) => use(port, camera), {
    cameras: [camera.folder],
  });
};

describe.each([model, other])("the photos of a %s", (model) => {
  it("come whole and in turn, whatever is in them", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const { state, photo } = yield* listen(port);
        expect(yield* state).toEqual(found({ model, state: "ready" }));
        yield* Effect.promise(() =>
          fc.assert(
            fc.asyncProperty(
              fc.uuid(),
              names.chain((all) =>
                fc.tuple(
                  ...all.map((name) => fc.tuple(fc.constant(name), contents)),
                ),
              ),
              async (shoot, shots) => {
                for (const [name, bytes] of shots) {
                  const file = `${shoot}-${name}`;
                  camera.press(file, bytes);
                  const came = await Effect.runPromise(photo);
                  expect(came.name).toBe(file);
                  expect(came.bytes).toEqual(new Uint8Array(bytes));
                  await Effect.runPromise(came.kept);
                }
              },
            ),
            { numRuns: 10 },
          ),
        );
      }).pipe(Effect.scoped),
    ));

  it("come all, also when nothing tells one from the next", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const { photo, ready } = yield* listen(port);
        yield* ready();
        const shots = [1, 2, 3].map((one) => Uint8Array.of(one));
        for (const bytes of shots) {
          camera.press("DSC00001.ARW", bytes);
        }
        for (const bytes of shots) {
          const came = yield* photo;
          expect(came).toMatchObject({ name: "DSC00001.ARW", bytes });
          yield* came.kept;
        }
      }).pipe(Effect.scoped),
    ));

  it("are only those taken since it is there", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.press("DSCF0001.JPG", Uint8Array.of(1));
        camera.plugIn(model);
        const { photo, ready } = yield* listen(port);
        yield* ready();
        camera.press("DSCF0002.JPG", Uint8Array.of(2));
        expect((yield* photo).name).toBe("DSCF0002.JPG");
      }).pipe(Effect.scoped),
    ));

  it("are left out when they are too large, and the next one comes", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const { photo, ready, state } = yield* listen(port);
        yield* ready();
        camera.press("DSCF0001.MOV", new Uint8Array(largest + 1));
        expect(yield* state).toBe("DSCF0001.MOV");
        camera.press("DSCF0002.RAF", new Uint8Array(largest));
        expect((yield* photo).name).toBe("DSCF0002.RAF");
      }).pipe(Effect.scoped),
    ));

  it("come from a camera that opens slowly, once it is ready", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.openSlowly();
        camera.plugIn(model);
        const { photo, ready } = yield* listen(port);
        yield* ready();
        camera.press("DSCF0001.RAF", new Uint8Array(3));
        expect((yield* photo).name).toBe("DSCF0001.RAF");
      }).pipe(Effect.scoped),
    ));

  it("come again to the next page, until one has them for good", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        yield* Effect.gen(function* () {
          const { state, photo } = yield* listen(port);
          yield* state;
          camera.press("DSCF0001.RAF", new Uint8Array(2500));
          expect((yield* photo).name).toBe("DSCF0001.RAF");
        }).pipe(Effect.scoped);
        yield* Effect.gen(function* () {
          const { photo, ready } = yield* listen(port);
          const again = yield* photo;
          expect(again).toMatchObject({ name: "DSCF0001.RAF" });
          yield* again.kept;
          yield* ready();
          // The next one is another, so that one was not in line any more.
          camera.press("DSCF0002.RAF", new Uint8Array(3));
          expect((yield* photo).name).toBe("DSCF0002.RAF");
        }).pipe(Effect.scoped);
      }),
    ));
});

describe("several cameras at once", () => {
  const withTwo = async (
    use: (
      port: number,
      first: TestCamera,
      second: TestCamera,
    ) => Effect.Effect<void, unknown>,
  ) => {
    const [first, second] = [await makeCamera(), await makeCamera()];
    return withCompanion([], (port) => use(port, first, second), {
      cameras: [first.folder, second.folder],
    });
  };

  it("send all that they take, also under the same names", () =>
    withTwo((port, first, second) =>
      Effect.gen(function* () {
        first.plugIn(model);
        second.plugIn(other);
        const { photo, ready } = yield* listen(port);
        yield* ready(2);
        yield* Effect.promise(() =>
          fc.assert(
            fc.asyncProperty(
              fc.uuid(),
              fc.array(fc.tuple(fc.nat(1), contents), { maxLength: 4 }),
              async (shoot, taken) => {
                // Pressed one after the other, with nobody taking them yet.
                for (const [index, [which, bytes]] of taken.entries()) {
                  const camera = which === 0 ? first : second;
                  camera.press(`${shoot}-${index}.RAF`, bytes);
                }
                const same = `${shoot}.RAF`;
                first.press(same, Uint8Array.of(0));
                second.press(same, Uint8Array.of(1));
                const came: string[] = [];
                for (let left = taken.length + 2; left > 0; left -= 1) {
                  const one = await Effect.runPromise(photo);
                  came.push(`${one.name} ${one.bytes.join()}`);
                  await Effect.runPromise(one.kept);
                }
                expect(came.toSorted()).toEqual(
                  [
                    ...taken.map(
                      ([, bytes], index) =>
                        `${shoot}-${index}.RAF ${bytes.join()}`,
                    ),
                    ...[`${same} 0`, `${same} 1`],
                  ].toSorted(),
                );
              },
            ),
            { numRuns: 10 },
          ),
        );
      }).pipe(Effect.scoped),
    ));

  it("come and go by themselves, and the others stay", () =>
    withTwo((port, first, second) =>
      Effect.gen(function* () {
        first.plugIn(model);
        const { photo, state } = yield* listen(port);
        const ready = { model, state: "ready" } as const;
        expect(yield* state).toEqual(found(ready));
        second.take();
        second.plugIn(other);
        expect(yield* state).toEqual(
          found(ready, { model: other, state: "busy" }),
        );
        second.giveBack();
        expect(yield* state).toEqual(
          found(ready, { model: other, state: "ready" }),
        );
        first.pullOut();
        expect(yield* state).toEqual(found({ model: other, state: "ready" }));
        second.press("DSC00001.ARW", new Uint8Array(3));
        expect((yield* photo).name).toBe("DSC00001.ARW");
      }).pipe(Effect.scoped),
    ));
});

describe("how it is with the camera", () => {
  it("is told as it changes", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        const { state } = yield* listen(port);
        expect(yield* state).toEqual({ _tag: "searching" });
        camera.take();
        camera.plugIn(model);
        // Until it is open, it only says who made it.
        expect(yield* state).toEqual(
          found({ model: "Fujifilm", state: "busy" }),
        );
        camera.giveBack();
        expect(yield* state).toEqual(found({ model, state: "ready" }));
        camera.pullOut();
        expect(yield* state).toEqual({ _tag: "searching" });
        camera.lendCard();
        for (const one of [model, other]) {
          camera.plugIn(one);
          expect(yield* state).toEqual(
            found({ model: one, state: "wrongMode" }),
          );
          camera.pullOut();
          expect(yield* state).toEqual({ _tag: "searching" });
        }
      }).pipe(Effect.scoped),
    ));

  it("is busy for a second page, until the first is gone", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const first = yield* Scope.make();
        const { state } = yield* Scope.provide(listen(port), first);
        expect(yield* state).toMatchObject({ _tag: "found" });
        const second = yield* listen(port);
        expect(yield* second.state).toEqual({ _tag: "busy" });
        yield* Scope.close(first, Exit.void);
        expect(yield* second.state).toMatchObject({ _tag: "found" });
      }).pipe(Effect.scoped),
    ));
});
