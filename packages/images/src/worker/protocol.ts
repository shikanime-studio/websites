import type { ExifTagEntry } from "../codec/exif";
import type { Frame, Overlay, RenderOptions } from "../engine";
import type { LoadedInfo } from "./darkroom";
import type { EditResult, OpenedCopy, SaveResult } from "./workspace";

/** Everything the worker can be asked to do, and what it answers with. */
export interface ImageWorkerTasks {
  exif: {
    input: { file: File; mimeType: string | undefined };
    output: Array<ExifTagEntry> | null;
  };
  preview: {
    input: { file: File; mimeType: string | undefined };
    output: { bytes: ArrayBuffer; type: string } | { blob: Blob; type: string } | null;
  };
  /** A small WebP, or `null` when the file has no image. */
  thumbnail: {
    input: { file: File; mimeType: string | undefined; longEdge: number };
    output: Blob | null;
  };
  /** Decode a photo onto the GPU; `null` without one. */
  load: {
    input: { file: File; mimeType: string | undefined };
    output: LoadedInfo | null;
  };
  /** Draw a loaded photo through a stack of overlays. */
  render: {
    input: {
      photo: number;
      overlays: readonly Overlay[];
      options: RenderOptions;
    };
    output: Frame;
  };
  unload: {
    input: { photo: number };
    output: void;
  };
  /** Start editing: copy the photo aside, or pick up its unsaved edits. */
  open: {
    input: { file: File; mimeType: string | undefined };
    output: OpenedCopy;
  };
  /** Change one field, writing only its bytes. */
  edit: {
    input: { session: string; id: string; value: number | string };
    output: EditResult;
  };
  /** Copy the changed bytes to the photo the user picked. */
  save: {
    input: { session: string; target: FileSystemFileHandle };
    output: SaveResult;
  };
  close: {
    input: { session: string; discard?: boolean };
    output: void;
  };
}

export type ImageTaskKind = keyof ImageWorkerTasks;

export type ImageWorkerRequest = {
  [K in ImageTaskKind]: {
    readonly id: number;
    readonly kind: K;
    readonly input: ImageWorkerTasks[K]["input"];
  };
}[ImageTaskKind];

export type ImageWorkerResponse = {
  [K in ImageTaskKind]:
    | {
      readonly id: number;
      readonly kind: K;
      readonly ok: true;
      readonly output: ImageWorkerTasks[K]["output"];
    }
    | {
      readonly id: number;
      readonly kind: K;
      readonly ok: false;
      readonly error: string;
    };
}[ImageTaskKind];

/** The slice of DedicatedWorkerGlobalScope the host needs. */
export interface WorkerScope {
  postMessage: (value: unknown, transfer?: Transferable[]) => void;
  addEventListener: (
    type: "message",
    listener: (event: MessageEvent) => void,
  ) => void;
}
