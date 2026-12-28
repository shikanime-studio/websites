import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { buildTiff } from "../codec/exif/exif-fixture";
import { NoGpu, StorageFailed } from "../errors";
import { serveImageWorker } from "./entry";
import { PhotoEngine } from "./photo-engine";
import { connectPorts } from "./port-fixture";

afterEach(() => void vi.unstubAllGlobals());

/** Serve a worker of its own, and use it the way a page does. */
function run<A, E>(
  use: (engine: PhotoEngine["Service"]) => Effect.Effect<A, E>,
) {
  const { page, worker } = connectPorts();
  /** As a browser does: the worker starts after the page made it. */
  const spawn = () => {
    vi.stubGlobal("self", worker);
    queueMicrotask(() => serveImageWorker([]));
    return page;
  };
  return PhotoEngine.pipe(
    Effect.flatMap(use),
    Effect.provide(PhotoEngine.layer(spawn)),
    Effect.runPromise,
  );
}

const value = "X-T4";
const tiff = buildTiff({
  ...{ littleEndian: true, entries: [{ tag: ModelTagId, value }] },
});
const photo = {
  file: new File([tiff], "photo.tiff"),
  mimeType: "image/tiff",
};

describe("serveImageWorker", () => {
  it("answers a page on the other side", async () => {
    expect(await run((engine) => engine.exif(photo))).toEqual([
      { tagId: ModelTagId, value },
    ]);
  });

  it("answers many questions at once, each with its own answer", async () => {
    const models = Array.from({ length: 40 }, (_, i) => `Camera ${i}`);
    const answers = await run((engine) =>
      Effect.forEach(
        models,
        (model) => {
          const entries = [{ tag: ModelTagId, value: model }];
          const bytes = buildTiff({ littleEndian: true, entries });
          const file = new File([bytes], "photo.tiff");
          return engine.exif({ ...photo, file });
        },
        { concurrency: "unbounded" },
      ),
    );
    expect(answers.map(([tag]) => tag!.value)).toEqual(models);
  });

  it("says what this browser lacks, as typed errors", async () => {
    const [gpu, draw, edit] = await run((engine) =>
      Effect.all([
        Effect.flip(engine.gpu),
        Effect.flip(Effect.scoped(engine.open(photo))),
        Effect.flip(Effect.scoped(engine.edit(photo))),
      ]),
    );
    expect(gpu).toBeInstanceOf(NoGpu);
    expect(draw).toBeInstanceOf(NoGpu);
    expect(edit).toBeInstanceOf(StorageFailed);
  });
});
