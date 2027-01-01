import type { ByteStore } from "../codec/store";
import type { CopyOptions } from "../usual";
import { Effect, Layer, ManagedRuntime } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { createMemoryStore } from "../codec/store";
import { buildTiff, wrapJpeg } from "../testings/exif";
import { usualCopies } from "../usual";
import { PrivateFiles, Workspace } from "./workspace";

const Jpeg = "image/jpeg";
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
    async *keys() {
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

function setup(options: Partial<CopyOptions> = {}) {
  const root = fakeDirectory();
  const files = Layer.succeed(PrivateFiles, {
    root: Effect.succeed(root as unknown as FileSystemDirectoryHandle),
  });
  const layer = Workspace.layerNoDeps({
    ...usualCopies,
    ...options,
  }).pipe(Layer.provide(files));
  /** A worker of its own, as each visit has. */
  const create = async () => {
    const worker = ManagedRuntime.make(layer);
    const workspace = await worker.runPromise(Workspace);
    const run = Effect.runPromise;
    return {
      stop: () => worker.dispose(),
      open: (file: File) => run(workspace.open(file, Jpeg)),
      edit: (session: string, id: string, value: number | string) =>
        run(workspace.edit(session, id, value)),
      save: (session: string, target: FileSystemFileHandle) =>
        run(workspace.save(session, target)),
      close: (session: string, discard = false) =>
        run(workspace.close(session, discard)),
    };
  };
  const copies = () => [
    ...root.directories.get("working-copies")!.directories.values(),
  ];
  return { layer, create, copies, disk: fakePhoto(photo) };
}

type Action =
  | { readonly kind: "edit"; readonly change: Partial<Fields> }
  | { readonly kind: "save" | "leave" | "stop" | "discard" | "crash" };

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
      kind: fc.constantFrom("save", "leave", "stop", "discard", "crash"),
    }),
  },
);

const steps = fc.array(action, { maxLength: 12 });
/** The photo may need many of these, or fit in one. */
const chunk = fc.integer({ min: 16, max: 2048 });

describe("any series of edits, saves, visits and crashes", () => {
  it("behaves as two sets of fields: the shown and the saved", async () => {
    await fc.assert(
      fc.property(steps, chunk, async (actions, chunk) => {
        const { create, copies, disk } = setup({ chunk });
        const visit = async () => {
          const workspace = await create();
          const file = await disk.target.getFile();
          return { workspace, ...(await workspace.open(file)) };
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
                expect(result).toBe(value);
              }
              shown = { ...shown, ...step.change };
              isEdited = true;
              break;
            case "save":
              await workspace.save(session, disk.target);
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
            case "stop":
              // The page goes away without a word.
              await workspace.stop();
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
        const { fields } = await (await setup().create()).open(file);
        expect(fields).toEqual(saved);
      }),
    );
  });
});

describe("a working copy", () => {
  it("leaves the photo alone until a save, then writes only what changed", async () => {
    const { create, disk } = setup();
    const workspace = await create();
    const { session, status, fields } = await workspace.open(
      await disk.target.getFile(),
    );
    expect(status).toBe("fresh");
    expect(fields).toEqual(Camera);

    expect(await workspace.edit(session, "model", "X")).toBe("X");
    expect(disk.writes).toEqual([]);

    const saved = await workspace.save(session, disk.target);
    expect(saved).toMatchObject({ bytesWritten: disk.writes[0]!.length });
    expect(disk.writes).toHaveLength(1);
    expect(disk.writes[0]!.length).toBeLessThan(64);
    // Nothing changed since, so there is nothing to write.
    expect(await workspace.save(session, disk.target)).toEqual({
      bytesWritten: 0,
    });
  });

  it("groups the flushes of edits made close together", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 2, max: 5000 }), async (flushAfter) => {
        const { layer, copies, disk } = setup({ flushAfter });
        const file = await disk.target.getFile();
        await Effect.gen(function* () {
          const workspace = yield* Workspace;
          const { session } = yield* workspace.open(file, Jpeg);
          const flush = vi.spyOn(copies()[0]!.files.get("meta.json")!, "flush");
          for (const value of ["a", "ab", "abc"]) {
            yield* workspace.edit(session, "model", value);
            yield* TestClock.adjust(flushAfter - 1);
          }
          expect(flush).not.toHaveBeenCalled();
          yield* TestClock.adjust(1);
          expect(flush).toHaveBeenCalledTimes(1);
        }).pipe(
          Effect.provide([layer, TestClock.layer()]),
          Effect.scoped,
          Effect.runPromise,
        );
      }),
      { numRuns: 20 },
    );
  });

  it("takes turns, however many edits and saves come at once", async () => {
    const values = fc.array(text, { minLength: 1, maxLength: 8 });
    await fc.assert(
      fc.property(values, async (models) => {
        const { create, disk } = setup();
        const workspace = await create();
        const { session } = await workspace.open(await disk.target.getFile());
        await Promise.all(
          models.flatMap((model) => [
            workspace.edit(session, "model", model),
            workspace.save(session, disk.target),
          ]),
        );
        const other = await setup().create();
        const { fields } = await other.open(await disk.target.getFile());
        expect(fields.model).toBe(models.at(-1));
      }),
      { numRuns: 30 },
    );
  });

  it("refuses to save over a photo that changed underneath", async () => {
    const { create, disk } = setup();
    const workspace = await create();
    const { session } = await workspace.open(await disk.target.getFile());
    await workspace.edit(session, "model", "X");
    disk.touch();
    await expect(workspace.save(session, disk.target)).rejects.toMatchObject({
      _tag: "PhotoChanged",
    });
    expect(disk.writes).toEqual([]);
  });

  it("says why an edit was refused and records nothing", async () => {
    const { create, disk } = setup();
    const workspace = await create();
    const file = await disk.target.getFile();
    const { session } = await workspace.open(file);
    // The length of a segment is in the file, but not for the user to change.
    for (const id of ["nope", "artist", "exifLength"]) {
      await expect(workspace.edit(session, id, 1)).rejects.toMatchObject({
        ...{ _tag: "EditRefused", reason: "unknownField" },
      });
    }
    await expect(workspace.open(file)).rejects.toMatchObject({
      ...{ _tag: "AlreadyOpen", file: "a.jpg" },
    });
    await workspace.close(session);
    expect((await workspace.open(file)).status).toBe("fresh");
  });

  it("will not save a copy whose write failed half way", async () => {
    const { create, copies, disk } = setup();
    const workspace = await create();
    const { session } = await workspace.open(await disk.target.getFile());
    vi.spyOn(copies()[0]!.files.get("data")!, "write").mockImplementation(
      () => {
        throw new Error("QuotaExceededError");
      },
    );
    await expect(workspace.edit(session, "model", "X")).rejects.toMatchObject({
      _tag: "CopyDamaged",
    });
    await expect(workspace.save(session, disk.target)).rejects.toMatchObject({
      _tag: "CopyDamaged",
    });
    expect(disk.writes).toEqual([]);
  });
});
