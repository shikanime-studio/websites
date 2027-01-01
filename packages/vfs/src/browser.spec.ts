import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { layerBrowser } from "./directory";
import { contentsOf, Vfs } from "./vfs";

afterEach(() => void vi.restoreAllMocks());

const refuseWith = (name: string) =>
  vi
    .spyOn(StorageManager.prototype, "getDirectory")
    .mockRejectedValue(new DOMException("No", name));

const addOne = (name: string, bytes: Uint8Array<ArrayBuffer>) =>
  Effect.gen(function* () {
    const vfs = yield* Vfs;
    return yield* vfs.create({
      ...{ folder: vfs.root, name },
      ...contentsOf(new Blob([bytes])),
    });
  });

describe("layerBrowser", () => {
  it("keeps files, also where the browser refuses its storage", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.boolean(),
        fc.uint8Array(),
        async (name, isRefused, all) => {
          vi.restoreAllMocks();
          if (isRefused) refuseWith("SecurityError");
          const entries = await addOne("a.jpg", all.slice()).pipe(
            Effect.andThen(Effect.flatMap(Vfs, (vfs) => vfs.list(vfs.root))),
            Effect.provide(layerBrowser(name)),
            Effect.runPromise,
          );
          expect(entries).toMatchObject([{ id: "a.jpg", size: all.length }]);
        },
      ),
      { numRuns: 20 },
    );
  });

  // Or what was kept would seem to be gone, as it is in the other one.
  it("does not go elsewhere for what may pass", async () => {
    refuseWith("InvalidStateError");
    const error = await Vfs.pipe(
      Effect.provide(layerBrowser("photos")),
      Effect.flip,
      Effect.runPromise,
    );
    expect(error).toMatchObject({ _tag: "Unavailable", where: "browser" });
  });
});
