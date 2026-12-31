import type {
  FoundPeople,
  LoadedPhoto,
  Overlay,
  PhotoSource,
  RenderEngine,
} from "../engine";
import type { Size } from "../engine/passes/framing";
import type { Resize } from "../output/resize";
import { Deferred, Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { buildTiff, wrapJpeg } from "../codec/exif/exif-fixture";
import { readExif } from "../codec/exif/exif-read";
import { buildRaf, XTrans } from "../codec/raf/raf-fixture";
import { anyPeople } from "../engine/graph/people-fixture";
import { NoGpu, OutOfGpuMemory } from "../errors";
import { drawingOf } from "../output/drawing-fixture";
import { LayersSchema } from "../output/formats";
import { readLayers } from "../output/photoshop-fixture";
import { longEdgeOf } from "../output/resize";
import { readTiff } from "../output/tiff-fixture";
import { Darkroom, Gpu } from "./darkroom";

const source = {
  mimeType: "image/x-fujifilm-raf",
  file: new Blob([
    buildRaf({
      ...{ width: 12, height: 8, data: new Uint16Array(96), black: 0 },
      ...{ crop: { x: 0, y: 0, width: 12, height: 8 }, pattern: XTrans },
      ...{ whiteBalance: [1, 1, 1], jpeg: new Uint8Array(4) },
    }),
  ]),
};
const options = { longEdge: 10 };
const size = { width: 1, height: 1 };
const frame = {
  bitmap: {} as ImageBitmap,
  ...{
    histogram: null,
    scopes: null,
    whole: size,
    area: { left: 0, top: 0, ...size },
  },
};

beforeEach(() => {
  vi.stubGlobal("createImageBitmap", async (blob: Blob) => blob);
});
afterEach(() => void vi.unstubAllGlobals());

/** A black drawing of a photo, as large as was asked for. */
function blackOf({ width, height }: Size, resize: Resize) {
  const scale = longEdgeOf({ width, height }, resize) / Math.max(width, height);
  const sideOf = (side: number) => Math.max(1, Math.round(side * scale));
  return drawingOf(sideOf(width), sideOf(height), () => [0, 0, 0, 1]);
}

/** GPUs that can be lost, and that know which photos they hold. */
function fakeGpu() {
  const started: Array<{ isOn: boolean; held: Set<LoadedPhoto> }> = [];
  const asked: Array<PhotoSource["kind"]> = [];
  /** Who was in the photo that was drawn last. */
  const drawn: Pick<LoadedPhoto, "people" | "pictures"> = {};
  let lose: Effect.Effect<unknown> = Effect.void;
  /** How many of the next loads do not fit. */
  const shortage = { loads: 0 };

  const start = Effect.gen(function* () {
    const lost = yield* Deferred.make<void>();
    lose = Deferred.succeed(lost, undefined);
    const held = new Set<LoadedPhoto>();
    const gpu = yield* Effect.acquireRelease(
      Effect.sync(() => {
        const created = { isOn: true, held };
        started.push(created);
        return created;
      }),
      (it) =>
        Effect.sync(() => {
          it.isOn = false;
        }),
    );
    const engine: RenderEngine = {
      largestSide: 8192,
      tryEffect: () => Effect.void,
      load: ({ kind }) =>
        Effect.suspend(() => {
          asked.push(kind);
          if (shortage.loads-- > 0) return Effect.fail(new OutOfGpuMemory());
          const view = {};
          const photo = { width: 30, height: 20, view } as LoadedPhoto;
          return Effect.acquireRelease(
            Effect.sync(() => {
              held.add(photo);
              return photo;
            }),
            () => Effect.sync(() => held.delete(photo)),
          );
        }),
      render: (photo) =>
        Effect.sync(() => {
          expect(gpu.isOn).toBe(true);
          expect(Array.from(held, ({ view }) => view)).toContain(photo.view);
          Object.assign(drawn, {
            ...{ people: photo.people, pictures: photo.pictures },
          });
          return frame;
        }),
      deliver: (photo, _, how) =>
        Effect.sync(() => {
          expect(Array.from(held, ({ view }) => view)).toContain(photo.view);
          return { ...blackOf(photo, how.resize), watermark: null };
        }),
      layers: (_, graph) =>
        Array.from({ length: graph.length + 1 }, (_, upTo) => ({
          ...{ upTo, kind: upTo === 0 ? "whole" : "part", opacity: 1 },
        })),
      deliverLayer: (photo, _, __, how) => {
        const picture = blackOf(photo, how.resize);
        return Effect.succeed({ picture, mask: picture });
      },
    };
    return { engine, lost: Deferred.await(lost) };
  });
  const layer = Darkroom.layer.pipe(
    Layer.provide(Layer.succeed(Gpu, { start })),
  );
  return {
    started,
    asked,
    drawn,
    shortage,
    layer,
    lose: Effect.suspend(() => lose),
  };
}

/** Let the fibers in the background do what they have to. */
const settle = Effect.promise(
  () => new Promise<void>((resolve) => setImmediate(resolve)),
).pipe(Effect.repeat({ times: 10 }));

describe("darkroom", () => {
  it("draws what is loaded, on one GPU, whatever is lost meanwhile", async () => {
    const action = fc.oneof(
      { weight: 3, arbitrary: fc.record({ kind: fc.constant("load") }) },
      {
        weight: 4,
        arbitrary: fc.record({
          kind: fc.constantFrom("render", "unload"),
          at: fc.nat(5),
        }),
      },
      {
        weight: 2,
        arbitrary: fc.record({
          kind: fc.constant("people"),
          at: fc.nat(5),
          found: fc.option(anyPeople),
        }),
      },
      fc.record({ kind: fc.constant("lose") }),
    );
    await fc.assert(
      fc.property(fc.array(action, { maxLength: 15 }), async (actions) => {
        const gpu = fakeGpu();
        await Effect.gen(function* () {
          const darkroom = yield* Darkroom;
          /** Every photo ever loaded, and whether it still is. */
          const photos: Array<{
            id: string;
            isLoaded: boolean;
            people?: FoundPeople | undefined;
          }> = [];
          for (const step of actions) {
            if (step.kind === "load") {
              const { photo } = yield* darkroom.load(source);
              photos.push({ id: photo, isLoaded: true });
            } else if (step.kind === "lose") {
              yield* gpu.lose;
              yield* settle;
              expect(gpu.started.every(({ isOn }) => !isOn)).toBe(true);
            } else if ("at" in step) {
              const photo = photos[step.at];
              if (!photo) continue;
              if (step.kind === "unload") {
                yield* darkroom.unload(photo.id);
                photo.isLoaded = false;
              } else if ("found" in step) {
                const told = yield* Effect.result(
                  darkroom.setPeople(photo.id, step.found),
                );
                expect(told._tag).toBe(photo.isLoaded ? "Success" : "Failure");
                photo.people = step.found ?? undefined;
              } else {
                const drawn = yield* Effect.result(
                  darkroom.render(photo.id, [], options),
                );
                expect(drawn).toMatchObject(
                  photo.isLoaded
                    ? { success: frame }
                    : { failure: { _tag: "NotOpen", id: photo.id } },
                );
                // Also after the GPU was lost, and never of another photo.
                if (photo.isLoaded) {
                  expect(gpu.drawn.people).toBe(photo.people);
                }
              }
            }
            const on = gpu.started.filter(({ isOn }) => isOn);
            expect(on.length).toBeLessThanOrEqual(1);
            const loaded = photos.filter(({ isLoaded }) => isLoaded).length;
            expect(on[0]?.held.size ?? 0).toBeLessThanOrEqual(loaded);
          }
        }).pipe(Effect.provide(gpu.layer), Effect.runPromise);
        // And when the worker stops, nothing is left.
        for (const { isOn, held } of gpu.started) {
          expect({ isOn, held: held.size }).toEqual({ isOn: false, held: 0 });
        }
      }),
    );
  });

  it("draws a photo with others that it is told of, while they are loaded", async () => {
    const names = fc.uniqueArray(fc.stringMatching(/^[0-9a-f]{32}$/), {
      maxLength: 3,
    });
    await fc.assert(
      fc.property(names, fc.boolean(), async (list, isLost) => {
        const gpu = fakeGpu();
        await Effect.gen(function* () {
          const darkroom = yield* Darkroom;
          const { photo } = yield* darkroom.load(source);
          const loaded = yield* Effect.forEach(list, () =>
            darkroom.load(source),
          );
          const pictures = Object.fromEntries(
            list.map((name, i) => [name, loaded[i]!.photo]),
          );
          if (isLost) {
            yield* gpu.lose;
            yield* settle;
          }
          yield* darkroom.render(photo, [], { ...options, pictures });
          const drawn = gpu.drawn.pictures ?? new Map();
          expect([...drawn.keys()].sort()).toEqual([...list].sort());
          const { held } = gpu.started.at(-1)!;
          for (const picture of drawn.values()) {
            expect(held.has(picture)).toBe(true);
          }
          for (const { photo: gone } of loaded.slice(0, 1)) {
            yield* darkroom.unload(gone);
            const error = yield* Effect.flip(
              darkroom.render(photo, [], { ...options, pictures }),
            );
            expect(error).toMatchObject({ _tag: "NotOpen", id: gone });
          }
        }).pipe(Effect.provide(gpu.layer), Effect.runPromise);
      }),
    );
  });

  it("shows the JPEG of a RAF that is too much for the GPU", async () => {
    await fc.assert(
      fc.property(fc.nat(3), async (loads) => {
        const gpu = fakeGpu();
        gpu.shortage.loads = loads;
        await Effect.gen(function* () {
          const darkroom = yield* Darkroom;
          const result = yield* Effect.result(darkroom.load(source));
          expect(gpu.asked).toEqual(
            loads === 0 ? ["sensor"] : ["sensor", "bitmap"],
          );
          expect(result).toMatchObject(
            loads < 2
              ? { success: { width: 30, height: 20 } }
              : { failure: { _tag: "OutOfGpuMemory" } },
          );
          // A failure is not kept: the next photo gets a fresh chance.
          gpu.shortage.loads = 0;
          yield* darkroom.load(source);
        }).pipe(Effect.provide(gpu.layer), Effect.runPromise);
      }),
    );
  });

  it("exports a loaded photo with how it was taken, and no other", async () => {
    vi.stubGlobal(
      "ImageData",
      class {
        height = 1;
      },
    );
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => ({ putImageData: () => {} });
        convertToBlob = async ({ type }: { type: string }) =>
          new Blob([Uint8Array.of(0xff, 0xd8, 0xff, 0xd9)], { type });
      },
    );
    const tags = [{ tagId: ModelTagId, value: "X-T4" }];
    const entries = [{ tag: ModelTagId, value: "X-T4" }];
    const tiff = buildTiff({ littleEndian: true, entries });
    const taken = {
      file: new Blob([new Uint8Array(wrapJpeg(tiff))]),
      mimeType: "image/jpeg",
    };
    await Effect.gen(function* () {
      const darkroom = yield* Darkroom;
      const { photo } = yield* darkroom.load(taken);
      const jpeg = { type: "image/jpeg", quality: 1 } as const;
      const file = yield* darkroom.export(photo, [], jpeg);
      const found = yield* readExif({ file, mimeType: file.type });
      expect(found).toEqual(expect.arrayContaining(tags));
      yield* darkroom.unload(photo);
      const error = yield* Effect.flip(darkroom.export(photo, [], jpeg));
      expect(error._tag).toBe("NotOpen");
    }).pipe(Effect.provide(fakeGpu().layer), Effect.runPromise);
  });

  it("puts each step in a TIFF by its name, and only when asked", async () => {
    const step: Overlay = { modules: {}, mask: { kind: "all" }, opacity: 1 };
    const name = fc.string({ minLength: 1, maxLength: 9 });
    await fc.assert(
      fc.property(
        fc.array(name, { maxLength: 3 }),
        name,
        fc.constantFrom(...LayersSchema.literals),
        async (names, original, layers) => {
          const packet = new TextEncoder().encode(`Of ${original}, as XMP`);
          const file = await Effect.gen(function* () {
            const darkroom = yield* Darkroom;
            const { photo } = yield* darkroom.load(source);
            return yield* darkroom.export(
              photo,
              names.map(() => step),
              {
                ...{ type: "image/tiff", quality: 1, layers },
                // Each pixel takes long without a GPU.
                resize: { by: "long", to: 3 },
                named: { original, names },
                packet,
              },
            );
          }).pipe(Effect.provide(fakeGpu().layer), Effect.runPromise);
          const tiff = await readTiff(file);
          const isLayered = layers === "steps";
          expect(tiff.has(37724)).toBe(isLayered);
          expect(tiff.bytesOf(700)).toEqual(packet);
          if (!isLayered) return;
          const read = await readLayers(tiff.bytesOf(37724));
          for (const { width, height } of read.layers) {
            expect([width, height]).toEqual([tiff.width, tiff.height]);
          }
          expect(read.layers.map(({ name }) => name)).toEqual([
            ...[original, ...names],
          ]);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("says how large a photo can be, on the GPU that then draws", async () => {
    await fc.assert(
      fc.property(fc.nat(3), async (photos) => {
        const gpu = fakeGpu();
        await Effect.gen(function* () {
          const darkroom = yield* Darkroom;
          expect(yield* darkroom.gpu).toEqual({ largestSide: 8192 });
          for (let i = 0; i < photos; i++) yield* darkroom.load(source);
          expect(gpu.started).toHaveLength(1);
        }).pipe(Effect.provide(gpu.layer), Effect.runPromise);
      }),
    );
  });

  it("opens nothing without a GPU", async () => {
    const start = Effect.fail(new NoGpu());
    const layer = Darkroom.layer.pipe(
      Layer.provide(Layer.succeed(Gpu, { start })),
    );
    const error = await Darkroom.pipe(
      Effect.flatMap(({ load }) => load(source)),
      Effect.flip,
      Effect.provide(layer),
      Effect.runPromise,
    );
    expect(error._tag).toBe("NoGpu");
  });
});
