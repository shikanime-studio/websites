import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoGpu, StorageFailed } from "../errors";
import { connectPorts } from "../testings/port";
import { serveImageWorker } from "./entry";
import { PhotoEngine } from "./photo-engine";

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

const photo = { file: new File([], "photo.tiff"), mimeType: "image/tiff" };

describe("serveImageWorker", () => {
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
