import type { GraphicsKind } from "@shikanime-studio/images";
import type { Feature } from "./features";
import { DrawFailed, NoGpu, OutOfGpuMemory } from "@shikanime-studio/images";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checks } from "./checks";

afterEach(() => void vi.unstubAllGlobals());

const unasked = () => Effect.die("not asked");

const anyKind = fc.constantFrom<GraphicsKind>("webgpu", "webgl");
const anySide = fc.integer({ min: 1 });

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
      fc.asyncProperty(anyKind, anySide, async (graphics, largestSide) => {
        const gpu = Effect.succeed({ graphics, largestSide });
        expect(await find("edits", gpu)).toEqual({
          isWorking: true,
          largestSide,
        });
        expect((await find("effects", gpu)).isWorking).toBe(
          graphics === "webgpu",
        );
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
      expect((await find("effects", Effect.fail(error))).isWorking).toBe(false);
    }
  });
});

type Failing = "folder" | "file" | "write";

/** Storage that takes some bytes of a file, and knows which files it has. */
function fakeStorage(room: number, fails?: Failing) {
  const files = new Map<string, number>();
  const refuse = (name: string) => {
    throw new DOMException("no", name);
  };
  const failing = (step: Failing) => {
    if (fails === step) refuse("InvalidStateError");
  };
  const folder = {
    getDirectoryHandle: async () => refuse("NotFoundError"),
    getFileHandle: async (name: string, options?: { create: boolean }) => {
      if (!options?.create && !files.has(name)) refuse("NotFoundError");
      failing("file");
      files.set(name, files.get(name) ?? 0);
      return {
        createWritable: async () => ({
          write: async (bytes: Uint8Array) => {
            failing("write");
            files.set(name, Math.min(room, bytes.length));
          },
          close: async () => {},
          abort: async () => {},
        }),
        getFile: async () =>
          new File([new Uint8Array(files.get(name) ?? 0)], name),
      };
    },
    removeEntry: async (name: string) => void files.delete(name),
  };
  const getDirectoryHandle = async () => {
    failing("folder");
    return folder;
  };
  const getDirectory = async () => ({ getDirectoryHandle });
  vi.stubGlobal("navigator", { storage: { getDirectory } });
  return files;
}

describe("copies", () => {
  it("work where a file is kept, and leave nothing behind", async () => {
    for (const fails of [undefined, "folder", "file", "write"] as const) {
      for (const room of [0, 1]) {
        const files = fakeStorage(room, fails);
        const { isWorking } = await find("copies");
        expect(isWorking).toBe(fails === undefined && room === 1);
        expect(files.size).toBe(0);
      }
    }
  });

  it("work in a private window that only has a database", async () => {
    const getDirectory = () =>
      Promise.reject(new DOMException("no", "SecurityError"));
    vi.stubGlobal("navigator", { storage: { getDirectory } });
    expect((await find("copies")).isWorking).toBe(true);
  });

  it("don't work where there is no storage at all", async () => {
    vi.stubGlobal("navigator", {});
    expect((await find("copies")).isWorking).toBe(false);
  });
});

it("asks the browser for its pickers", async () => {
  const pickers = {
    folders: "showDirectoryPicker",
    saving: "showSaveFilePicker",
  } as const;
  for (const feature of ["folders", "saving"] as const) {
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
