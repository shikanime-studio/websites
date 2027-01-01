import type { Cause } from "effect";
import type { Frame } from "../engine";
import type { DrawingPatience } from "../usual";
import type { Drawing } from "./photo-engine";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import {
  Context,
  Deferred,
  Effect,
  Fiber,
  Layer,
  Queue,
  Result,
  Stream,
} from "effect";
import { RpcServer } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DrawFailed } from "../errors";
import { anyPeople } from "../testings/people";
import { connectPorts } from "../testings/port";
import { usualPatience } from "../usual";
import { ImageRpcs } from "./contract";
import { PhotoEngine } from "./photo-engine";

const source = { file: new File([], "photo.jpg"), mimeType: "image/jpeg" };

/** Bitmaps say how large they were asked to be, to tell them apart. */
const frameOf = (longEdge: number): Frame => ({
  bitmap: {
    ...{ width: longEdge, height: 1, close: () => {} },
  } as unknown as ImageBitmap,
  histogram: null,
  scopes: null,
  whole: { width: longEdge, height: 1 },
  isRough: false,
  area: { left: 0, top: 0, width: longEdge, height: 1 },
});
const drawing = (longEdge: number): Drawing => ({
  overlays: [],
  options: { longEdge },
});

/** Let messages go back and forth until it is so, and a little longer. */
const settle = (isSo: () => boolean) =>
  Effect.promise(async () => {
    const turn = () => new Promise<void>((resolve) => setTimeout(resolve, 1));
    for (let i = 0; i < 500 && !isSo(); i++) await turn();
    await turn();
  });

/** A worker that draws when `ready`, and records what it was asked. */
function fakeWorker(
  ready: Effect.Effect<unknown, DrawFailed> = Effect.void,
  patience?: DrawingPatience,
  roughOf: (longEdge: number) => boolean = () => false,
) {
  const drawn: Array<Drawing["options"]> = [];
  const asked: Array<readonly [string, unknown]> = [];
  const note = <A>(name: string, payload: unknown, answer: A) =>
    Effect.sync(() => {
      asked.push([name, payload]);
      return answer;
    });
  const handlers = ImageRpcs.toLayer({
    gpu: () => Effect.succeed({ largestSide: 8192 }),
    load: () => Effect.succeed({ photo: "7", width: 30, height: 20 }),
    render: ({ options }) =>
      note("render", options.longEdge, {
        ...frameOf(options.longEdge),
        isRough: options.quick === true && roughOf(options.longEdge),
      }).pipe(
        Effect.tap(() => Effect.sync(() => drawn.push(options))),
        Effect.tap(ready),
      ),
    export: ({ options }) => note("export", options.type, new Blob([])),
    people: (payload) => note("people", { ...payload }, undefined),
    tryEffect: () => Effect.void,
    unload: ({ photo }) => note("unload", photo, undefined),
    open: () =>
      Effect.succeed({
        ...{ session: "s", status: "fresh", fields: { model: "X-T4" } },
      } as const),
    edit: (payload) => note("edit", payload, payload.value),
    save: ({ session }) => note("save", session, { bytesWritten: 1 }),
    close: (payload) => note("close", { ...payload }, undefined),
  });
  const { page, worker, moved } = connectPorts();
  const server = RpcServer.layer(ImageRpcs).pipe(
    Layer.provide(handlers),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(BrowserWorkerRunner.layerMessagePort(worker)),
  );
  const layer = Layer.merge(
    PhotoEngine.layer(() => page, patience),
    server,
  );
  return { layer, asked, moved, drawn };
}

describe("photoEngine", () => {
  it("draws one frame at a time, and always the newest drawing", async () => {
    // Drawings come in and frames are finished, in any order.
    const events = fc.array(fc.constantFrom("ask", "finish"), {
      maxLength: 20,
    });
    await fc.assert(
      fc.property(events, async (list) => {
        const finish = Effect.runSync(Queue.unbounded<void>());
        const { layer, asked, moved } = fakeWorker(Queue.take(finish));
        // The same, said with two variables.
        const expected: number[] = [];
        const done: number[] = [];
        let isDrawing = false;
        let waiting: number | null = null;
        const start = () => {
          isDrawing = waiting !== null;
          if (waiting !== null) expected.push(waiting);
          waiting = null;
        };

        const frames = await Effect.gen(function* () {
          const photo = yield* (yield* PhotoEngine).open(source);
          const drawings = yield* Queue.unbounded<Drawing, Cause.Done>();
          const fiber = yield* Effect.forkScoped(
            Stream.runCollect(
              photo.frames(Stream.fromQueue(drawings), {
                onDrawn: ({ options }) =>
                  Effect.sync(() => done.push(options.longEdge)),
              }),
            ),
          );
          for (const [i, event] of list.entries()) {
            if (event === "ask") {
              yield* Queue.offer(drawings, drawing(i));
              waiting = i;
              if (!isDrawing) start();
            } else if (isDrawing) {
              yield* Queue.offer(finish, undefined);
              start();
            }
            yield* settle(() => asked.length >= expected.length);
            expect(asked.map(([, longEdge]) => longEdge)).toEqual(expected);
          }
          // Nothing more comes: what waits is still drawn.
          yield* Queue.end(drawings);
          yield* Queue.offerAll(finish, [undefined, undefined]);
          if (waiting !== null) start();
          return yield* Fiber.join(fiber);
        }).pipe(Effect.scoped, Effect.provide(layer), Effect.runPromise);

        const drawn = frames.map(
          (frame) => Result.getOrThrow(frame).bitmap.width,
        );
        expect(drawn).toEqual(expected);
        expect(done).toEqual(expected);
        const last = list.lastIndexOf("ask");
        if (last >= 0) expect(drawn.at(-1)).toBe(last);
        // Frames are moved out of the worker, not copied.
        expect(moved).toHaveLength(drawn.length);
      }),
    );
  });

  it("draws again what looks rough, once nothing newer comes", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }),
        async (roughness) => {
          const { layer, drawn } = fakeWorker(
            Effect.void,
            { ...usualPatience, rest: "30 millis" },
            (at) => roughness[at]!,
          );
          const frames = await Effect.gen(function* () {
            const photo = yield* (yield* PhotoEngine).open(source);
            const drawings = roughness.map((_, at) => ({
              overlays: [],
              options: { longEdge: at, finest: 9 },
            }));
            return yield* photo
              .frames(Stream.fromIterable(drawings).pipe(Stream.rechunk(1)))
              .pipe(Stream.runCollect);
          }).pipe(Effect.scoped, Effect.provide(layer), Effect.runPromise);
          const last = roughness.length - 1;
          const fine = drawn.filter(({ quick }) => !quick);
          expect(fine.map(({ longEdge }) => longEdge)).toEqual(
            roughness[last] ? [last] : [],
          );
          expect(Result.getOrThrow(frames.at(-1)!).isRough).toBe(false);
          // None of the quick ones is lost.
          expect(frames).toHaveLength(drawn.length);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("draws on after the GPU was lost, and after a drawing that fails", async () => {
    await fc.assert(
      fc.property(fc.nat(7), fc.nat(4), async (failures, times) => {
        let left = failures;
        const lost = new DrawFailed({ message: "The device was lost" });
        const { layer } = fakeWorker(
          Effect.suspend(() => (left-- > 0 ? Effect.fail(lost) : Effect.void)),
          { ...usualPatience, again: { pause: "1 millis", times } },
        );
        const first = Effect.runSync(Deferred.make<void>());
        const [one, two] = await Effect.gen(function* () {
          const photo = yield* (yield* PhotoEngine).open(source);
          return yield* photo
            .frames(
              // The next drawing comes once there is an answer to this one.
              Stream.make(8, 9).pipe(
                Stream.rechunk(1),
                Stream.tap((at) =>
                  at === 9 ? Deferred.await(first) : Effect.void,
                ),
                Stream.map(drawing),
              ),
            )
            .pipe(
              Stream.tap(() => Deferred.succeed(first, undefined)),
              Stream.runCollect,
            );
        }).pipe(Effect.scoped, Effect.provide(layer), Effect.runPromise);
        // Each drawing is tried once, and then so many times again.
        const tries = times + 1;
        expect(Result.isSuccess(one!)).toBe(failures < tries);
        expect(Result.isSuccess(two!)).toBe(failures < 2 * tries);
      }),
      { numRuns: 8 },
    );
  });

  it("frees the photo in the worker, whether or not drawing went well", async () => {
    await fc.assert(
      fc.property(fc.nat(3), fc.boolean(), async (renders, isOk) => {
        const { layer, asked } = fakeWorker();
        await Effect.gen(function* () {
          const photo = yield* (yield* PhotoEngine).open(source);
          expect(photo).toMatchObject({ width: 30, height: 20 });
          for (let i = 0; i < renders; i++) yield* photo.render(drawing(9));
          if (!isOk) yield* Effect.fail("something else");
        }).pipe(
          Effect.scoped,
          Effect.exit,
          Effect.provide(layer),
          Effect.runPromise,
        );
        expect(asked).toEqual([
          ...Array.from({ length: renders }).fill(["render", 9]),
          ["unload", "7"],
        ]);
      }),
    );
  });

  it("closes a working copy with its scope, and keeps its edits", async () => {
    await fc.assert(
      fc.property(fc.boolean(), async (discard) => {
        const { layer, asked } = fakeWorker();
        await Effect.gen(function* () {
          const copy = yield* (yield* PhotoEngine).edit(source);
          expect(copy).toMatchObject({
            ...{ status: "fresh", fields: { model: "X-T4" } },
          });
          expect(yield* copy.setField("model", "X-T5")).toBe("X-T5");
          if (discard) yield* copy.discard;
        }).pipe(Effect.scoped, Effect.provide(layer), Effect.runPromise);
        expect(asked.map(([name]) => name)).toEqual(["edit", "close"]);
        expect(asked.at(-1)![1]).toEqual({ session: "s", discard });
      }),
    );
  });

  it("has a worker of its own each time, also within one program", async () => {
    const workers = [fakeWorker(), fakeWorker()];
    await Effect.gen(function* () {
      for (const { layer } of workers) {
        const engine = Context.get(yield* Layer.build(layer), PhotoEngine);
        yield* Effect.scoped(engine.open(source));
      }
    }).pipe(Effect.scoped, Effect.runPromise);
    for (const { asked } of workers) expect(asked).toEqual([["unload", "7"]]);
  });

  it("tells the worker who is in which photo", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.option(anyPeople), { maxLength: 4 }),
        async (list) => {
          const { layer, asked } = fakeWorker();
          await Effect.gen(function* () {
            const photo = yield* (yield* PhotoEngine).open(source);
            yield* Effect.forEach(list, photo.setPeople);
          }).pipe(Effect.scoped, Effect.provide(layer), Effect.runPromise);
          expect(asked.filter(([name]) => name === "people")).toEqual(
            list.map((found) => ["people", { photo: "7", found }]),
          );
        },
      ),
      { numRuns: 10 },
    );
  });
});
