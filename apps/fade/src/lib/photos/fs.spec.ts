// @vitest-environment node
import type { Place } from "../projects/place";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { memoryPlace } from "../projects/place-fixture";
import { pickDirectory, scanPlace } from "./fs";

/** The first bytes of a PNG, which is how a type is told. */
const png = Uint8Array.from([
  ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  ...[0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52],
]);

const folderOf = (files: ReadonlyMap<string, boolean>) =>
  memoryPlace(
    Array.from(files, ([name, isPhoto]) => [name, isPhoto ? png : "text"]),
  );

const stem = fc.constantFrom("a", "b", "c.d", "e");
const extension = fc.constantFrom(".png", ".raf", ".arw", ".fade.tif", "");
const files = fc
  .array(fc.tuple(stem, extension, fc.boolean()), { maxLength: 16 })
  .map((list) => new Map(list.map(([s, e, isPhoto]) => [s + e, isPhoto])));

const base = (name: string) => name.replace(/(?:\.fade)?\.[^.]*$/, "");
const scan = ({ vfs }: Place) => Effect.runPromise(scanPlace(vfs));

describe("scanPlace", () => {
  it("lists every file once, by name, behind the photo of the same name", async () => {
    await fc.assert(
      fc.property(files, async (folder) => {
        const items = await scan(await folderOf(folder));
        const names = items.map(({ name }) => name);
        const all = items.flatMap((item) => [item, ...item.sidecars]);
        expect(all.map(({ name }) => name).sort()).toEqual(
          [...folder.keys()].sort(),
        );
        expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
        for (const item of items) {
          const isPhoto = item.mimeType?.startsWith("image/") ?? false;
          for (const { name, mimeType } of item.sidecars) {
            expect(base(name)).toBe(base(item.name));
            // Something to look at always comes before what goes with it.
            if (mimeType?.startsWith("image/")) expect(isPhoto).toBe(true);
          }
        }
      }),
    );
  });
});

describe("scanPlace, far away", () => {
  it("tells files by their names, and reads none of them", async () => {
    const { vfs } = await folderOf(
      new Map([
        ["a.raf", false],
        ["a2.arw", false],
        ["b", true],
      ]),
    );
    const items = await Effect.runPromise(
      scanPlace({
        ...vfs,
        abilities: { ...vfs.abilities, isOffline: false },
        file: () => Effect.die("read"),
        read: () => Stream.die("read"),
      }),
    );
    expect(items.map(({ mimeType }) => mimeType)).toEqual([
      "image/x-fujifilm-raf",
      "image/x-sony-arw",
      undefined,
    ]);
  });
});

describe("pickDirectory", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it.each([
    [undefined, "PickerMissing"],
    [new DOMException("No", "AbortError"), "PickCancelled"],
    [new DOMException("No", "SecurityError"), "PickFailed"],
  ])("tells %s apart: %s", async (reason, tag) => {
    vi.stubGlobal("window", globalThis);
    if (reason) {
      vi.stubGlobal("showDirectoryPicker", async () => {
        throw reason;
      });
    }
    const error = await Effect.runPromise(Effect.flip(pickDirectory));
    expect(error._tag).toBe(tag);
  });
});
