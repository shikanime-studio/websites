import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickDirectory, scanDirectory } from "./fs";

/** The first bytes of a PNG, which is how a type is told. */
const png = Uint8Array.from([
  ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  ...[0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52],
]);

const folderOf = (files: ReadonlyMap<string, boolean>) =>
  ({
    async *values() {
      yield { kind: "directory", name: "a folder" };
      for (const [name, isPhoto] of files) {
        const content = isPhoto ? png : "text";
        yield {
          ...{ kind: "file", name },
          getFile: async () => new File([content], name),
        };
      }
    },
  }) as unknown as FileSystemDirectoryHandle;

const stem = fc.constantFrom("a", "b", "c.d", "e");
const extension = fc.constantFrom(".png", ".raf", ".xmp", "");
const files = fc
  .array(fc.tuple(stem, extension, fc.boolean()), { maxLength: 16 })
  .map((list) => new Map(list.map(([s, e, isPhoto]) => [s + e, isPhoto])));

describe("scanDirectory", () => {
  it("lists every file once, by name, behind the photo of the same name", async () => {
    await fc.assert(
      fc.property(files, async (folder) => {
        const items = await Effect.runPromise(scanDirectory(folderOf(folder)));
        const names = items.map(({ handle }) => handle.name);
        const all = items.flatMap((item) => [item, ...item.sidecars]);
        expect(all.map(({ handle }) => handle.name).sort()).toEqual(
          [...folder.keys()].sort(),
        );
        expect(names).toEqual(
          [...names].sort((a, b) => a.localeCompare(b)),
        );
        for (const item of items) {
          const isPhoto = item.mimeType?.startsWith("image/") ?? false;
          for (const { handle, mimeType } of item.sidecars) {
            const base = (name: string) => name.replace(/\.[^.]*$/, "");
            expect(base(handle.name)).toBe(base(item.handle.name));
            // Something to look at always comes before what goes with it.
            if (mimeType?.startsWith("image/")) expect(isPhoto).toBe(true);
          }
        }
      }),
    );
  });
});

describe("pickDirectory", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it.each([
    [undefined, "PickerMissing"],
    [new DOMException("No", "AbortError"), "PickCancelled"],
    [new DOMException("No", "SecurityError"), "PickFailed"],
  ])("tells %s apart: %s", async (reason, tag) => {
    if (reason) {
      vi.stubGlobal("showDirectoryPicker", async () => {
        throw reason;
      });
    }
    const error = await Effect.runPromise(Effect.flip(pickDirectory));
    expect(error._tag).toBe(tag);
  });
});
