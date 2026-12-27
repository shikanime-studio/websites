// @vitest-environment node
import type { FileItem } from "./fs";
import { Effect } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { memoryPlace } from "../projects/place-fixture";
import { openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import {
  galleryFilesAtom,
  galleryViewAtom,
  indexOfName,
  removePhotoAtom,
} from "./gallery-atoms";

const item = (name: string) =>
  ({ name, sidecars: [], mimeType: "image/jpeg" }) as unknown as FileItem;
const names = fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1 });

describe("the photo that was selected", () => {
  it("is found by its name, wherever other files have moved it", async () => {
    await fc.assert(
      fc.property(names, fc.nat(), (all, pick) => {
        const name = all[pick % all.length]!;
        const files = [...all].sort().map(item);
        expect(files[indexOfName(files, name)]?.name).toBe(name);
      }),
    );
  });

  it("gives way to the first when it is gone or was never chosen", async () => {
    await fc.assert(
      fc.property(names, ([gone, ...rest]) => {
        const files = rest.map(item);
        expect(indexOfName(files, gone!)).toBe(0);
        expect(indexOfName(files, null)).toBe(0);
      }),
    );
  });
});

describe("a photo that is removed", () => {
  /** Enough of a JPEG to be told by its first bytes. */
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]);
  const read = (registry: AtomRegistry.AtomRegistry) =>
    Effect.runPromise(AtomRegistry.getResult(registry, galleryViewAtom));

  it("goes with what is beside it, and leaves the next one on screen", async () => {
    const place = await memoryPlace([
      ...["a.jpg", "b.jpg", "c.jpg"].map((name) => [name, jpeg] as const),
      ["b.xmp", "<x/>"],
    ]);
    const registry = AtomRegistry.make();
    registry.mount(galleryFilesAtom);
    registry.set(openPlaceAtom, place);
    registry.set(selectedNameAtom, "b.jpg");
    const before = await read(registry);
    expect(before.selectedFile?.sidecars.map(({ name }) => name)).toEqual([
      "b.xmp",
    ]);

    registry.mount(removePhotoAtom);
    registry.set(removePhotoAtom, before.selectedFile!);
    await Effect.runPromise(AtomRegistry.getResult(registry, removePhotoAtom));
    await vi.waitFor(() => {
      expect(registry.get(galleryFilesAtom)).toHaveLength(2);
    });
    const { files, selectedFile } = await read(registry);
    expect(files.map(({ name }) => name)).toEqual(["a.jpg", "c.jpg"]);
    expect(selectedFile?.name).toBe("c.jpg");
    const left = await Effect.runPromise(place.vfs.list(place.vfs.root));
    expect(left.map(({ name }) => name).sort()).toEqual(["a.jpg", "c.jpg"]);
  });
});
