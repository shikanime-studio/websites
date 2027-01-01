import type { FromCamera } from "./page";
import { Effect, Exit, Queue, Scope, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shoot } from "./page";
import { makeCamera } from "./testings/camera";
import { layerPage, secret, withCompanion } from "./testings/companion";

/** Both ends over a real WebSocket, with a stand-in for gPhoto2. */

const largest = 100_000;
const model = "Fuji Fujifilm X-T5";
const names = fc.uniqueArray(fc.stringMatching(/^DSCF\d{4}\.(?:JPG|RAF)$/), {
  minLength: 1,
  maxLength: 4,
});
const contents = fc.uint8Array({ maxLength: 4000, size: "max" });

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
  /** From then on, no photo that is taken is missed. */
  const ready = Effect.repeat(Queue.take(heard), {
    until: (one) => one._tag === "State" && one.state._tag === "ready",
  });
  return { state, photo, ready };
});

const withCamera = (
  use: (
    port: number,
    camera: ReturnType<typeof makeCamera>,
  ) => Effect.Effect<void, unknown>,
) => {
  const camera = makeCamera();
  return withCompanion([], (port) => use(port, camera), {
    camera: camera.folder,
  });
};

describe("the photos of a camera", () => {
  it("come whole and in turn, whatever is in them", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const { state, photo } = yield* listen(port);
        expect(yield* state).toEqual({ _tag: "ready", model });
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

  it("are left out when they are too large, and the next one comes", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const { photo, ready, state } = yield* listen(port);
        yield* ready;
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
        yield* ready;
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
          yield* ready;
          // The next one is another, so that one was not in line any more.
          camera.press("DSCF0002.RAF", new Uint8Array(3));
          expect((yield* photo).name).toBe("DSCF0002.RAF");
        }).pipe(Effect.scoped);
      }),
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
        expect(yield* state).toEqual({ _tag: "busy" });
        camera.giveBack();
        expect(yield* state).toEqual({ _tag: "ready", model });
        camera.pullOut();
        expect(yield* state).toEqual({ _tag: "searching" });
        const card = "Sony Alpha-A7 IV (MTP mode)";
        camera.plugIn(card);
        expect(yield* state).toEqual({ _tag: "wrongMode", model: card });
      }).pipe(Effect.scoped),
    ));

  it("is busy for a second page, until the first is gone", () =>
    withCamera((port, camera) =>
      Effect.gen(function* () {
        camera.plugIn(model);
        const first = yield* Scope.make();
        const { state } = yield* Scope.provide(listen(port), first);
        expect(yield* state).toMatchObject({ _tag: "ready" });
        const second = yield* listen(port);
        expect(yield* second.state).toEqual({ _tag: "busy" });
        yield* Scope.close(first, Exit.void);
        expect(yield* second.state).toMatchObject({ _tag: "ready" });
      }).pipe(Effect.scoped),
    ));

  it("says when gPhoto2 is not installed", () =>
    withCompanion([], (port) =>
      Effect.gen(function* () {
        const { state } = yield* listen(port);
        expect(yield* state).toEqual({ _tag: "missing" });
      }).pipe(Effect.scoped),
    ));
});
