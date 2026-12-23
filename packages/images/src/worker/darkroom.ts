import type {
  Frame,
  LoadedPhoto,
  Overlay,
  RenderEngine,
  RenderOptions,
  RenderPlugin,
} from "../engine";
import { createRenderEngine, readPhoto, requestRenderDevice } from "../engine";

/** The photos a worker is showing, and the GPU that draws them. */
export interface Darkroom {
  /** `null` when this browser has no GPU to draw with. */
  load: (
    file: File,
    mimeType: string | undefined,
  ) => Promise<LoadedInfo | null>;
  render: (
    photo: number,
    overlays: readonly Overlay[],
    options: RenderOptions,
  ) => Promise<Frame>;
  unload: (photo: number) => Promise<void>;
}

export interface LoadedInfo {
  readonly photo: number;
  readonly width: number;
  readonly height: number;
}

interface Entry {
  readonly file: File;
  readonly mimeType: string | undefined;
}

export function createDarkroom(plugins: readonly RenderPlugin[]): Darkroom {
  const files = new Map<number, Entry>();
  let loaded = new Map<number, Promise<LoadedPhoto>>();
  let engine: Promise<RenderEngine | null> | undefined;
  let nextId = 1;

  async function startEngine(): Promise<RenderEngine | null> {
    const device = await requestRenderDevice();
    if (!device) return null;
    void device.lost.then(() => {
      // Everything on the GPU is gone. The next render starts over.
      engine = undefined;
      loaded = new Map();
    });
    return createRenderEngine(device, plugins);
  }

  async function currentEngine(): Promise<RenderEngine | null> {
    engine ??= startEngine();
    try {
      return await engine;
    } catch (error) {
      engine = undefined;
      throw error;
    }
  }

  async function decode(on: RenderEngine, entry: Entry): Promise<LoadedPhoto> {
    const { file, mimeType } = entry;
    const source = await readPhoto(file, mimeType, on.largestSide);
    try {
      return await on.load(source);
    } catch (error) {
      if (source.kind !== "sensor") throw error;
      // The JPEG in the RAF takes a fraction of the memory.
      return on.load(await readPhoto(file, mimeType, 0));
    }
  }

  function photoOn(on: RenderEngine, id: number): Promise<LoadedPhoto> {
    const known = loaded.get(id);
    if (known) return known;
    const entry = files.get(id);
    if (!entry) return Promise.reject(new Error("This photo is not open"));
    const photo = decode(on, entry);
    loaded.set(id, photo);
    return photo;
  }

  async function unload(id: number): Promise<void> {
    const photo = loaded.get(id);
    files.delete(id);
    loaded.delete(id);
    // A photo that failed to load holds nothing.
    (await photo?.catch(() => null))?.destroy();
  }

  return {
    async load(file, mimeType) {
      const on = await currentEngine();
      if (!on) return null;
      const id = nextId++;
      files.set(id, { file, mimeType });
      try {
        const { width, height } = await photoOn(on, id);
        return { photo: id, width, height };
      } catch (error) {
        await unload(id);
        throw error;
      }
    },
    async render(id, overlays, options) {
      const on = await currentEngine();
      if (!on) throw new Error("WebGPU is no longer available");
      return on.render(await photoOn(on, id), overlays, options);
    },
    unload,
  };
}
