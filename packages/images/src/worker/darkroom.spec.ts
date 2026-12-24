import type { LoadedPhoto, PhotoSource } from "../engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderEngine,
  readPhoto,
  requestRenderDevice,
} from "../engine";
import { createDarkroom } from "./darkroom";

vi.mock("../engine", () => ({
  createRenderEngine: vi.fn(),
  readPhoto: vi.fn(),
  requestRenderDevice: vi.fn(),
}));

const file = new File([], "photo.raf");
const type = "image/x-fujifilm-raf";
const options = { longEdge: 10 };
const sensor = { kind: "sensor" } as PhotoSource;
const jpeg = { kind: "bitmap" } as PhotoSource;

/** A GPU that can be lost, and an engine that says which photos it holds. */
function plugInGpu() {
  let lose = () => {};
  const lost = new Promise<void>((resolve) => {
    lose = resolve;
  });
  const held = new Set<LoadedPhoto>();
  const load = vi.fn(async (_source: PhotoSource): Promise<LoadedPhoto> => {
    const photo = {
      ...{ width: 30, height: 20 },
      destroy: () => void held.delete(photo),
    } as unknown as LoadedPhoto;
    held.add(photo);
    return photo;
  });
  const render = vi.fn(async (photo: LoadedPhoto) => {
    if (!held.has(photo)) throw new Error("Drawn after it was freed");
    return "frame";
  });
  vi.mocked(requestRenderDevice).mockResolvedValueOnce({ lost } as never);
  vi.mocked(createRenderEngine).mockReturnValueOnce({
    ...{ largestSide: 8192, load, render },
  } as never);
  return { lose, held, load, render };
}

beforeEach(() => {
  vi.resetAllMocks();
  // Asked for a photo of no size, there is only the JPEG.
  vi.mocked(readPhoto).mockImplementation(async (_file, _type, largest) =>
    largest === 0 ? jpeg : sensor,
  );
});

describe("createDarkroom", () => {
  it("opens nothing without a GPU", async () => {
    vi.mocked(requestRenderDevice).mockResolvedValue(null);
    const darkroom = createDarkroom([]);
    expect(await darkroom.load(file, type)).toBeNull();
    await expect(darkroom.render(1, [], options)).rejects.toThrow("WebGPU");
  });

  it("holds a photo on the GPU until it is unloaded", async () => {
    const { held } = plugInGpu();
    const darkroom = createDarkroom([]);
    const first = await darkroom.load(file, type);
    const second = await darkroom.load(file, type);
    expect(first).toMatchObject({ width: 30, height: 20 });
    expect(first!.photo).not.toBe(second!.photo);
    expect(await darkroom.render(first!.photo, [], options)).toBe("frame");

    await darkroom.unload(first!.photo);
    expect(held.size).toBe(1);
    await expect(darkroom.render(first!.photo, [], options)).rejects.toThrow(
      "not open",
    );
    await darkroom.unload(second!.photo);
    expect(held.size).toBe(0);
  });

  it("shows the JPEG of a RAF that is too much for the GPU", async () => {
    const { load } = plugInGpu();
    load.mockRejectedValueOnce(new Error("Out of memory"));
    expect(await createDarkroom([]).load(file, type)).not.toBeNull();
    expect(readPhoto).toHaveBeenCalledWith(file, type, 8192);
    expect(load.mock.calls).toEqual([[sensor], [jpeg]]);
  });

  it("says so when even that fails, and can open the next photo", async () => {
    const { load } = plugInGpu();
    load.mockRejectedValueOnce(new Error("Out of memory"));
    load.mockRejectedValueOnce(new Error("Still out of memory"));
    const darkroom = createDarkroom([]);
    await expect(darkroom.load(file, type)).rejects.toThrow("Still");
    expect(await darkroom.load(file, type)).not.toBeNull();
  });

  it("starts over when the GPU is lost, without the page noticing", async () => {
    const before = plugInGpu();
    const after = plugInGpu();
    const darkroom = createDarkroom([]);
    const opened = await darkroom.load(file, type);
    before.lose();
    await Promise.resolve();
    expect(await darkroom.render(opened!.photo, [], options)).toBe("frame");
    expect(before.render).not.toHaveBeenCalled();
    expect(after.render).toHaveBeenCalledOnce();
  });
});
