import type { Graph, Size, View } from "@shikanime-studio/images";
import { ModelTagId } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect, Exit, Layer, Schedule, Scope } from "effect";
import { workerEngine } from "../../src/lib/photos/engines";
import { photoReaderLayer } from "../../src/lib/photos/photo-engine";

/**
 * Runs in the page, from the dev server: what the tests ask of the real worker,
 * GPU and private file system, which unit tests replace.
 */

interface Pixels extends Size {
  readonly data: Float64Array | Uint8ClampedArray;
}

const readPixels = (bitmap: ImageBitmap): Pixels => {
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  return { width, height, data };
};

const pixelsOf = (bitmap: ImageBitmap) => {
  const { data, ...size } = readPixels(bitmap);
  return { ...size, data: [...data] };
};

/** The pixels of a photo through each graph, or `null` without WebGPU. */
export const draw = (
  file: File,
  mimeType: string,
  stacks: Graph[],
  view?: View,
) =>
  Effect.gen(function* () {
    const engine = yield* PhotoEngine;
    const photo = yield* engine.open({ file, mimeType });
    const frames = yield* Effect.forEach(stacks, (overlays) =>
      Effect.map(
        photo.render({ overlays, options: { longEdge: 120, view } }),
        ({ bitmap }) => pixelsOf(bitmap),
      ),
    );
    return { size: [photo.width, photo.height], frames };
  }).pipe(
    Effect.catchTag("NoGpu", () => Effect.succeed(null)),
    Effect.scoped,
    Effect.provide(workerEngine.layer),
    Effect.runPromise,
  );

/** Each pixel that is `times` smaller is the average of what it covers. */
function smaller({ width, height, data }: Pixels, times: number): Pixels {
  const size = {
    width: Math.floor(width / times),
    height: Math.floor(height / times),
  };
  const sums = new Float64Array(size.width * size.height * 4);
  for (let y = 0; y < size.height * times; y++) {
    for (let x = 0; x < size.width * times; x++) {
      const row = Math.floor(y / times) * size.width;
      const to = (row + Math.floor(x / times)) * 4;
      const from = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) sums[to + c]! += data[from + c]!;
    }
  }
  return { ...size, data: sums.map((sum) => sum / times ** 2) };
}

/** How far two pictures are apart, out of 255, on average. */
function apart(a: Pixels, b: Pixels): number {
  let sum = 0;
  for (const [at, value] of a.data.entries()) {
    sum += Math.abs(value - b.data[at]!);
  }
  return sum / a.data.length;
}

/**
 * For each graph, how far the photo on a screen is from its file, looked at from
 * afar. `null` without WebGPU. Its sides have to be multiples of `times`.
 */
export const fromFile = (file: File, graphs: readonly Graph[], times: number) =>
  Effect.gen(function* () {
    const engine = yield* PhotoEngine;
    const photo = yield* engine.open({ file, mimeType: file.type });
    const longEdge = Math.max(photo.width, photo.height);
    return yield* Effect.forEach(graphs, (overlays) =>
      Effect.gen(function* () {
        const drawn = (edge: number) =>
          Effect.map(
            photo.render({
              overlays,
              options: { longEdge: edge, finest: longEdge },
            }),
            ({ bitmap }) => readPixels(bitmap),
          );
        const whole = smaller(yield* drawn(longEdge), times);
        return apart(whole, yield* drawn(longEdge / times));
      }),
    );
  }).pipe(
    Effect.catchTag("NoGpu", () => Effect.succeed(null)),
    Effect.scoped,
    Effect.provide(workerEngine.layer),
    Effect.runPromise,
  );

const mimeType = "image/jpeg";

const spawn = () =>
  new Worker(new URL("../../src/workers/images.worker.ts", import.meta.url), {
    type: "module",
  });

const LongName = "A camera name that is far longer than the original one";

/** Edit a photo and save it, then lose the tab during a second edit. */
export const editAndLoseTab = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.gen(function* () {
    const root = yield* Effect.promise(() => navigator.storage.getDirectory());
    const target = yield* Effect.promise(async () => {
      const handle = await root.getFileHandle("photo.jpg", { create: true });
      const writable = await handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      return handle;
    });
    const source = Effect.promise(async () => ({
      file: await target.getFile(),
      mimeType,
    }));

    // Never closed: a tab that is lost does not say goodbye.
    const lost = yield* Scope.make();
    let worker: Worker | undefined;
    const first = yield* PhotoEngine.pipe(
      Effect.provide(
        yield* Layer.buildWithScope(
          PhotoEngine.layer(() => (worker = spawn())),
          lost,
        ),
      ),
    );
    const copy = yield* Scope.provide(first.edit(yield* source), lost);
    const small = yield* copy.setField("model", "X");
    const saved = yield* copy.save(target);
    const { file: smallFile } = yield* source;
    yield* copy.setField("model", LongName);
    worker!.terminate();

    const second = yield* PhotoEngine;
    const visit = yield* Scope.make();
    const restored = yield* second.edit(yield* source).pipe(
      Scope.provide(visit),
      // The browser frees the lost worker's file locks a moment later.
      Effect.retry({ times: 20, schedule: Schedule.spaced("100 millis") }),
    );
    yield* restored.save(target);
    yield* Scope.close(visit, Exit.void);

    const { file } = yield* source;
    const reader = yield* PhotoReader;
    const tags = yield* reader.exif({ file, mimeType });
    const bitmap = yield* Effect.promise(() => createImageBitmap(file));
    const left = yield* Effect.promise(async () => {
      const copies = await root.getDirectoryHandle("working-copies");
      let count = 0;
      for await (const _ of copies.values()) count++;
      return count;
    });
    return {
      status: copy.status,
      small,
      bytesWritten: saved.bytesWritten,
      smallSize: smallFile.size,
      restoredStatus: restored.status,
      hasLongName:
        tags.find(({ tagId }) => tagId === ModelTagId)?.value === LongName,
      width: bitmap.width,
      left,
    };
  }).pipe(
    Effect.provide(Layer.merge(workerEngine.layer, photoReaderLayer)),
    Effect.runPromise,
  );
