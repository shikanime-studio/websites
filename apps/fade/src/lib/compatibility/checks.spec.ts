import type { Feature } from "./features";
import { DrawFailed, NoGpu, OutOfGpuMemory } from "@shikanime-studio/images";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checks } from "./checks";

afterEach(() => void vi.unstubAllGlobals());

const unasked = () => Effect.die("not asked");

const find = (
  feature: Feature,
  gpu: PhotoEngine["Service"]["gpu"] = Effect.die("not asked"),
) =>
  checks[feature].pipe(
    Effect.provideService(PhotoEngine, {
      gpu,
      open: unasked,
      tryEffect: unasked,
      edit: unasked,
    }),
    Effect.runPromise,
  );

describe("edits", () => {
  it("work where the engine starts, with the size that it says", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1 }), async (largestSide) => {
        expect(await find("edits", Effect.succeed({ largestSide }))).toEqual({
          isWorking: true,
          largestSide,
        });
      }),
    );
  });

  it("have advice for each way in which it does not", async () => {
    const ways = [
      [new NoGpu(), "compat.edits.missing"],
      [new NoGpu({ isRefused: true }), "compat.edits.refused"],
      [new OutOfGpuMemory(), "compat.edits.failed"],
      [new DrawFailed({ message: "" }), "compat.edits.failed"],
    ] as const;
    for (const [error, advice] of ways) {
      expect(await find("edits", Effect.fail(error))).toEqual({
        isWorking: false,
        advice,
      });
    }
  });
});

/** Storage that takes some bytes of a file, and knows which files it has. */
function fakeStorage(room: number, fails?: "directory" | "file" | "write") {
  const files = new Set<string>();
  const failing = (step: typeof fails) => {
    if (fails === step) throw new DOMException("no", "SecurityError");
  };
  const root = {
    getFileHandle: async (name: string) => {
      failing("file");
      files.add(name);
      let size = 0;
      return {
        createWritable: async () => ({
          write: async (bytes: Uint8Array) => {
            failing("write");
            size = Math.min(room, bytes.length);
          },
          close: async () => {},
        }),
        getFile: async () => ({ size }),
      };
    },
    removeEntry: async (name: string) => void files.delete(name),
  };
  const getDirectory = async () => {
    failing("directory");
    return root;
  };
  vi.stubGlobal("navigator", { storage: { getDirectory } });
  return files;
}

describe("copies", () => {
  it("work where a file is kept, and leave nothing behind", async () => {
    for (const fails of [undefined, "directory", "file", "write"] as const) {
      for (const room of [0, 1]) {
        const files = fakeStorage(room, fails);
        const { isWorking } = await find("copies");
        expect(isWorking).toBe(fails === undefined && room === 1);
        expect(files.size).toBe(0);
      }
    }
  });

  it("don't work where there is no storage at all", async () => {
    vi.stubGlobal("navigator", {});
    expect((await find("copies")).isWorking).toBe(false);
  });
});

it("asks the browser for its pickers, and for who watches folders", async () => {
  const pickers = {
    folders: "showDirectoryPicker",
    watching: "FileSystemObserver",
    saving: "showSaveFilePicker",
  } as const;
  for (const feature of ["folders", "watching", "saving"] as const) {
    vi.stubGlobal(pickers[feature], () => {});
    expect((await find(feature)).isWorking).toBe(true);
    Reflect.deleteProperty(window, pickers[feature]);
    expect((await find(feature)).isWorking).toBe(false);
  }
});

it("takes a PNG for no WebP", async () => {
  for (const type of ["image/webp", "image/png"]) {
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => null;
        convertToBlob = async () => new Blob([], { type });
      },
    );
    const { isWorking } = await find("webp");
    expect(isWorking).toBe(type === "image/webp");
  }
  vi.stubGlobal("OffscreenCanvas", undefined);
  expect((await find("webp")).isWorking).toBe(false);
});
