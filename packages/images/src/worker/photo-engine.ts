import type { ExifTagEntry } from "../codec/exif";
import type { Frame, Overlay, RenderOptions } from "../engine";
import type { EditResult, FieldValues, SaveResult } from "./workspace";
import { createImageWorkerClient } from "./client";

/**
 * The engine as an app uses it: photos to open, and commands on them. Messages,
 * ids and sessions stay behind it.
 */
export interface PhotoEngine {
  exif: (file: File, mimeType?: string) => Promise<ExifTagEntry[] | null>;
  thumbnail: (
    file: File,
    mimeType: string | undefined,
    longEdge: number,
  ) => Promise<Blob | null>;
  /** Decode a photo to draw it; `null` in a browser without WebGPU. */
  open: (file: File, mimeType?: string) => Promise<OpenPhoto | null>;
  dispose: () => void;
}

export interface OpenPhoto {
  /** As displayed: a photo taken sideways is already turned. */
  readonly width: number;
  readonly height: number;
  /**
   * Draw the photo. When calls come faster than frames, only the newest is
   * drawn, and those it replaced answer `null`.
   */
  render: (
    overlays: readonly Overlay[],
    options: RenderOptions,
  ) => Promise<Frame | null>;
  /** The metadata that can be edited, as it was when first asked for. */
  fields: () => Promise<FieldValues>;
  /** Change one field in the working copy, writing only its bytes. */
  setField: (id: string, value: number | string) => Promise<EditResult>;
  /** Write the changed fields to the photo. */
  save: (target: FileSystemFileHandle) => Promise<SaveResult>;
  /** Unsaved fields are kept for the next visit, unless `discard` is set. */
  close: (options?: { readonly discard?: boolean }) => Promise<void>;
}

/** Runs one call at a time. A call that waits is replaced by a newer one. */
export function latestOnly<A extends unknown[], B>(
  run: (...args: A) => Promise<B>,
): (...args: A) => Promise<B | null> {
  let isBusy = false;
  let waiting: { args: A; settle: (result: Promise<B> | null) => void } | null =
    null;

  const start = async (args: A): Promise<B> => {
    isBusy = true;
    try {
      return await run(...args);
    } finally {
      isBusy = false;
      const next = waiting;
      waiting = null;
      next?.settle(start(next.args));
    }
  };

  return (...args) => {
    if (!isBusy) return start(args);
    waiting?.settle(null);
    return new Promise((resolve) => {
      waiting = { args, settle: resolve };
    });
  };
}

export function createPhotoEngine(worker: Worker): PhotoEngine {
  const { run, dispose } = createImageWorkerClient(worker);

  return {
    exif: (file, mimeType) => run("exif", { file, mimeType }),
    thumbnail: (file, mimeType, longEdge) =>
      run("thumbnail", { file, mimeType, longEdge }),
    dispose,
    async open(file, mimeType) {
      const loaded = await run("load", { file, mimeType });
      if (!loaded) return null;
      const { photo, width, height } = loaded;

      // Copying the file is only worth it once its fields are wanted.
      let copy: ReturnType<typeof run<"open">> | undefined;
      const workingCopy = async () => {
        copy ??= run("open", { file, mimeType });
        try {
          return await copy;
        } catch (error) {
          copy = undefined;
          throw error;
        }
      };

      return {
        width,
        height,
        render: latestOnly((overlays, options) =>
          run("render", { photo, overlays, options }),
        ),
        fields: async () => (await workingCopy()).fields,
        async setField(id, value) {
          const { session } = await workingCopy();
          return run("edit", { session, id, value });
        },
        async save(target) {
          const { session } = await workingCopy();
          return run("save", { session, target });
        },
        async close({ discard = false } = {}) {
          await run("unload", { photo });
          if (!copy) return;
          const { session } = await copy;
          await run("close", { session, discard });
        },
      };
    },
  };
}
