import type { RpcClient } from "effect/rpc";
import { Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { buildTiff } from "../codec/exif/exif-fixture";
import { ImageRpcs } from "./contract";
import { Darkroom } from "./darkroom";
import { handlersLayer } from "./handlers";
import { Workspace } from "./workspace";

const file = new File([], "photo.jpg");
const mimeType = "image/jpeg";
const session = "s";
const target = {
  ...{ getFile: () => {}, createWritable: () => {} },
} as unknown as FileSystemFileHandle;
const overlays = [
  {
    ...{ modules: { light: { exposure: 1 } }, opacity: 1 },
    mask: { kind: "all" as const },
  },
];
const jpeg = { type: "image/jpeg", quality: 0.9 } as const;
const options = { longEdge: 100, histogram: true };

type ImageClient = RpcClient.FromGroup<typeof ImageRpcs>;

/** Run with services whose every method records its name and arguments. */
function record<A, E>(
  use: (client: ImageClient) => Effect.Effect<A, E>,
): Promise<unknown[][]> {
  const calls: unknown[][] = [];
  const recorder = (name: string) =>
    new Proxy({} as never, {
      get: (_, method) => {
        const call = (...args: unknown[]) =>
          Effect.sync(() => void calls.push([name, method, ...args]));
        // This one is an effect by itself, and not a function that gives one.
        return method === "gpu" ? call() : call;
      },
    });
  const services = Layer.mergeAll(
    Layer.succeed(Darkroom, recorder("darkroom")),
    Layer.succeed(Workspace, recorder("workspace")),
  );
  return RpcTest.makeClient(ImageRpcs).pipe(
    Effect.flatMap(use),
    Effect.provide(handlersLayer.pipe(Layer.provide(services))),
    Effect.scoped,
    Effect.as(calls),
    Effect.runPromise,
  );
}
describe("handlers", () => {
  it("hand each request to the service for it", async () => {
    const calls = await record((client) =>
      Effect.gen(function* () {
        yield* client.gpu();
        yield* client.load({ file, mimeType });
        yield* client.render({ photo: "1", overlays, options });
        yield* client.export({ photo: "1", overlays, options: jpeg });
        yield* client.unload({ photo: "1" });
        yield* client.open({ file, mimeType });
        yield* client.edit({ session, id: "model", value: "X" });
        yield* client.save({ session, target });
        yield* client.close({ session, discard: true });
      }),
    );
    expect(calls).toEqual([
      ["darkroom", "gpu"],
      ["darkroom", "load", { file, mimeType }],
      ["darkroom", "render", "1", overlays, options],
      ["darkroom", "export", "1", overlays, jpeg],
      ["darkroom", "unload", "1"],
      ["workspace", "open", file, mimeType],
      ["workspace", "edit", session, "model", "X"],
      ["workspace", "save", session, target],
      ["workspace", "close", session, true],
    ]);
  });

  it("read EXIF without any service", async () => {
    const model = fc.string({ unit: "grapheme-ascii", minLength: 1 });
    await fc.assert(
      fc.property(
        model.map((value) => value.trim()),
        async (value) => {
          const entries = [{ tag: ModelTagId, value }];
          const tiff = new File(
            [buildTiff({ littleEndian: true, entries })],
            "photo.tiff",
          );
          const calls = await record((client) =>
            client
              .exif({ file: tiff, mimeType: "image/tiff" })
              .pipe(
                Effect.map((tags) =>
                  expect(tags).toEqual([{ tagId: ModelTagId, value }]),
                ),
              ),
          );
          expect(calls).toEqual([]);
        },
      ),
    );
  });
});
