import type { ByteStore } from "../codec/store";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { buildTiff, wrapJpeg } from "../codec/exif-fixture";
import { createMemoryStore } from "../codec/store";
import { createWorkspace } from "./workspace";

const Tags = { make: 0x010f, model: 0x0110, orientation: 0x0112 };
const Camera = { make: "Fujifilm", model: "X-T4", orientation: 1 };
type Fields = Record<keyof typeof Camera, string | number>;

/** Stands for the image data: far more bytes than the EXIF before it. */
const pixels = Uint8Array.from({ length: 5000 }, (_, i) => i % 251);
const exif = wrapJpeg(
  buildTiff({
    littleEndian: true,
    entries: (["make", "model", "orientation"] as const).map((id) => ({
      tag: Tags[id],
      value: Camera[id],
    })),
  }),
);
const photo = new Uint8Array([...exif, ...pixels]);

const bytesOf = (store: ByteStore) => {
  const bytes = new Uint8Array(store.getSize());
  store.read(bytes, { at: 0 });
  return bytes;
};

/** The parts of an origin private file system that the workspace uses. */
interface FakeDirectory {
  files: Map<string, ByteStore>;
  directories: Map<string, FakeDirectory>;
  [method: string]: unknown;
}

function fakeDirectory(): FakeDirectory {
  const files = new Map<string, ByteStore>();
  const directories = new Map<string, FakeDirectory>();
  return {
    files,
    directories,
    async *keys () {
      yield* [...directories.keys()];
    },
    getDirectoryHandle: async (name: string) => {
      const found = directories.get(name) ?? fakeDirectory();
      directories.set(name, found);
      return found;
    },
    getFileHandle: async (name: string, options?: { create?: boolean }) => {
      if (!files.has(name)) {
        if (!options?.create) throw new Error("NotFoundError");
        files.set(name, createMemoryStore(new Uint8Array()));
      }
      const store = files.get(name)!;
      return {
        createSyncAccessHandle: async () => store,
        getFile: async () => new File([bytesOf(store)], name),
      };
    },
    removeEntry: async (name: string) => void directories.delete(name),
  };
}

/** A photo on the user's disk that records what a save writes. */
function fakePhoto(bytes: Uint8Array<ArrayBuffer>) {
  let file = new File([bytes], "a.jpg", { lastModified: 1 });
  const writes: Array<{ position: number; length: number }> = [];
  const target = {
    getFile: async () => file,
    createWritable: async () => {
      const store = createMemoryStore(new Uint8Array(await file.arrayBuffer()));
      return {
        write: async (chunk: {
          position: number;
          data: Uint8Array<ArrayBuffer>;
        }) => {
          writes.push({ position: chunk.position, length: chunk.data.length });
          store.write(chunk.data, { at: chunk.position });
        },
        truncate: async (size: number) => store.truncate(size),
        close: async () => {
          file = new File([bytesOf(store)], "a.jpg", {
            lastModified: file.lastModified + 1,
          });
        },
        abort: async () => {},
      };
    },
  };
  return {
    writes,
    target: target as unknown as FileSystemFileHandle,
    touch: () => {
      file = new File([file], "a.jpg", { lastModified: 99 });
    },
  };
}

function setup() {
  const root = fakeDirectory();
  const create = () =>
    createWorkspace({
      getRoot: async () => root as unknown as FileSystemDirectoryHandle,
      flushDelay: 1,
    });
  const copies = () => [
    ...root.directories.get("working-copies")!.directories.values(),
  ];
  return { create, copies, disk: fakePhoto(photo) };
}

const Jpeg = "image/jpeg";

type Action =
  | { readonly kind: "edit"; readonly change: Partial<Fields> }
  | { readonly kind: "save" | "leave" | "discard" | "crash" };

const text = fc.string({ unit: "grapheme", maxLength: 80 });
const action: fc.Arbitrary<Action> = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("edit"),
      change: fc.oneof(
        fc.record({ make: text }),
        fc.record({ model: text }),
        fc.record({ orientation: fc.nat(0xffff) }),
      ),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constantFrom("save", "leave", "discard", "crash"),
    }),
  },
);

describe("any series of edits, saves, visits and crashes", () => {
  it("behaves as two sets of fields: the shown and the saved", async () => {
    await fc.assert(
      fc.property(fc.array(action, { maxLength: 12 }), async (actions) => {
        const { create, copies, disk } = setup();
        const visit = async () => {
          const workspace = create();
          const file = await disk.target.getFile();
          return { workspace, ...(await workspace.open(file, Jpeg)) };
        };
        // The model that the real thing is held against.
        let saved: Fields = { ...Camera };
        let shown: Fields = saved;
        let isEdited = false;

        let now = await visit();
        const comeBack = async () => {
          now = await visit();
          expect(now.status).toBe(isEdited ? "restored" : "fresh");
          expect(now.fields).toEqual(shown);
        };

        for (const step of [...actions, { kind: "save" } as const]) {
          const { workspace, session } = now;
          const writes = disk.writes.length;
          switch (step.kind) {
            case "edit":
              for (const [id, value] of Object.entries(step.change)) {
                const result = await workspace.edit(session, id, value);
                expect(result).toEqual({ ok: true, value });
              }
              shown = { ...shown, ...step.change };
              isEdited = true;
              break;
            case "save":
              expect(await workspace.save(session, disk.target)).toMatchObject({
                ok: true,
              });
              saved = shown;
              isEdited = false;
              break;
            case "crash":
              // The tab dies in the middle of a move.
              copies()[0]!.files.get("data")!.truncate(100);
              await comeBack();
              break;
            case "leave":
              await workspace.close(session);
              expect(copies()).toHaveLength(isEdited ? 1 : 0);
              await comeBack();
              break;
            case "discard":
              await workspace.close(session, true);
              expect(copies()).toHaveLength(0);
              shown = saved;
              isEdited = false;
              await comeBack();
          }
          // Only a save touches the user's photo.
          if (step.kind !== "save") expect(disk.writes).toHaveLength(writes);
        }

        const file = await disk.target.getFile();
        const bytes = new Uint8Array(await file.arrayBuffer());
        expect(bytes.subarray(-pixels.length)).toEqual(pixels);
        const { fields } = await setup().create().open(file, Jpeg);
        expect(fields).toEqual(saved);
      }),
    );
  });
});

describe("a working copy", () => {
  it("leaves the photo alone until a save, then writes only what changed", async () => {
    const { create, disk } = setup();
    const workspace = create();
    const { session, status, fields } = await workspace.open(
      await disk.target.getFile(),
      Jpeg,
    );
    expect(status).toBe("fresh");
    expect(fields).toEqual(Camera);

    expect(await workspace.edit(session, "model", "X")).toEqual({
      ok: true,
      value: "X",
    });
    expect(disk.writes).toEqual([]);

    const saved = await workspace.save(session, disk.target);
    expect(saved).toMatchObject({ ok: true });
    expect(disk.writes).toHaveLength(1);
    expect(disk.writes[0]!.length).toBeLessThan(64);
    // Nothing changed since, so there is nothing to write.
    expect(await workspace.save(session, disk.target)).toEqual({
      ok: true,
      bytesWritten: 0,
    });
  });

  it("groups the flushes of edits made close together", async () => {
    vi.useFakeTimers();
    try {
      const { create, copies, disk } = setup();
      const workspace = create();
      const file = await disk.target.getFile();
      const opened = workspace.open(file, Jpeg);
      await vi.runAllTimersAsync();
      const { session } = await opened;
      const flush = vi.spyOn(copies()[0]!.files.get("meta.json")!, "flush");
      for (const value of ["a", "ab", "abc"]) {
        await workspace.edit(session, "model", value);
      }
      expect(flush).not.toHaveBeenCalled();
      await vi.runAllTimersAsync();
      expect(flush).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses to save over a photo that changed underneath", async () => {
    const { create, disk } = setup();
    const workspace = create();
    const { session } = await workspace.open(
      await disk.target.getFile(),
      Jpeg,
    );
    await workspace.edit(session, "model", "X");
    disk.touch();
    expect(await workspace.save(session, disk.target)).toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(disk.writes).toEqual([]);
  });

  it("says why an edit was refused and records nothing", async () => {
    const { create, disk } = setup();
    const workspace = create();
    const file = await disk.target.getFile();
    const { session } = await workspace.open(file, Jpeg);
    // The length of a segment is in the file, but not for the user to change.
    for (const id of ["nope", "artist", "exifLength"]) {
      expect(await workspace.edit(session, id, 1)).toEqual({
        ok: false,
        reason: "unknownField",
      });
    }
    await expect(workspace.open(file, Jpeg)).rejects.toThrow("already open");
    await workspace.close(session);
    expect((await workspace.open(file, Jpeg)).status).toBe("fresh");
  });

  it("will not save a copy whose write failed half way", async () => {
    const { create, copies, disk } = setup();
    const workspace = create();
    const { session } = await workspace.open(
      await disk.target.getFile(),
      Jpeg,
    );
    vi.spyOn(copies()[0]!.files.get("data")!, "write").mockImplementation(
      () => {
        throw new Error("QuotaExceededError");
      },
    );
    await expect(workspace.edit(session, "model", "X")).rejects.toThrow(
      "Quota",
    );
    await expect(workspace.save(session, disk.target)).rejects.toThrow(
      "damaged",
    );
    expect(disk.writes).toEqual([]);
  });
});
