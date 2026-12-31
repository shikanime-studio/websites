// @vitest-environment node
import type { Place } from "../projects/place";
import type { FileItem } from "./fs";
import { Deferred, Effect } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { memoryPlace } from "../projects/place-fixture";
import { openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import {
  galleryFilesAtom,
  galleryViewAtom,
  indexOfName,
  removeCopiesAtom,
  selectedItemAtom,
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

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]);

describe("a place that opens over another", () => {
  /** A place that is read only once it may be. */
  const slowPlace = async (kept: Place["kept"], name: string) => {
    const place = await memoryPlace([[name, jpeg]]);
    const mayRead = Effect.runSync(Deferred.make<void>());
    const list: typeof place.vfs.list = (folder) =>
      Effect.andThen(Deferred.await(mayRead), place.vfs.list(folder));
    return {
      place: { ...place, kept, vfs: { ...place.vfs, list } },
      answer: () => Effect.runSync(Deferred.succeed(mayRead, undefined)),
    };
  };
  const project = (id: string) => ({ project: id });
  const drive = (id: string) => ({
    ...{ drive: id, kind: "boites", name: "shoot" },
  });

  /** Opens both, the second of which is not read yet. */
  const openBoth = async (before: Place["kept"], after: Place["kept"]) => {
    const registry = AtomRegistry.make();
    registry.mount(galleryViewAtom);
    registry.mount(selectedItemAtom);
    const shown = () => registry.get(selectedItemAtom)?.name;
    const [one, other] = await Promise.all([
      slowPlace(before, "a.jpg"),
      slowPlace(after, "b.jpg"),
    ]);
    one.answer();
    registry.set(openPlaceAtom, one.place);
    await vi.waitFor(() => expect(shown()).toBe("a.jpg"));
    registry.set(openPlaceAtom, other.place);
    return { shown, answer: other.answer };
  };

  it.each([
    [project("one"), project("other")],
    [drive("one"), drive("other")],
    [drive("one"), { ...drive("one"), kind: "google" }],
    [project("one"), "browser" as const],
  ])("takes the photos of the one before away: %j, %j", async (one, other) => {
    const { shown, answer } = await openBoth(one, other);
    expect(shown()).toBeUndefined();
    answer();
    await vi.waitFor(() => expect(shown()).toBe("b.jpg"));
  });

  it.each([[project("one")], [drive("one")], ["browser" as const]])(
    "keeps its own on screen while it is read again: %j",
    async (kept) => {
      const { shown, answer } = await openBoth(kept, kept);
      expect(shown()).toBe("a.jpg");
      answer();
      await vi.waitFor(() => expect(shown()).toBe("b.jpg"));
    },
  );
});

describe("a photo that is removed", () => {
  const read = (registry: AtomRegistry.AtomRegistry) =>
    Effect.runPromise(AtomRegistry.getResult(registry, galleryViewAtom));

  it("goes with what is beside it, and leaves the next one on screen", async () => {
    const place = await memoryPlace([
      ...["a.jpg", "b.jpg", "c.jpg"].map((name) => [name, jpeg] as const),
      ["b.fade.tif", "<x/>"],
    ]);
    const registry = AtomRegistry.make();
    registry.mount(galleryFilesAtom);
    registry.set(openPlaceAtom, place);
    registry.set(selectedNameAtom, "b.jpg");
    const before = await read(registry);
    expect(before.selectedFile?.sidecars.map(({ name }) => name)).toEqual([
      "b.fade.tif",
    ]);

    registry.mount(removeCopiesAtom);
    registry.set(removeCopiesAtom, [before.selectedFile!]);
    await Effect.runPromise(AtomRegistry.getResult(registry, removeCopiesAtom));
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
