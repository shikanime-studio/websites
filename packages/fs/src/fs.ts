/**
 * Filesystem abstraction layer.
 *
 * Provides a uniform interface for file operations that can be backed by
 * different implementations. Currently implements the Local provider via
 * the File System Access API (browser); further providers can be added by
 * implementing the FileSystem interface when one actually exists.
 */

import { fileTypeFromBlob } from "file-type";

/** A file item that can be opened and read */
export interface FileItem {
  name: string;
  mimeType?: string | undefined;
  size?: number | undefined;
  lastModified?: number | undefined;
  /** Sidecar files associated with this file (e.g., .xmp alongside .raf) */
  sidecars: Array<FileItem>;
  /** The underlying storage handle — used by the provider */
  handle: FileSystemFileHandle;
}

/** Result of a file read operation */
export interface FileData {
  /** The file content as ArrayBuffer */
  data: ArrayBuffer;
  /** MIME type detected from file content */
  mimeType?: string | undefined;
  /** The original file name */
  name: string;
}

/**
 * FileSystem interface — the contract for file operations.
 * Implementations provide access to different storage backends.
 */
export interface FileSystem {
  /** Ask the browser for a directory and return its file items */
  scanDirectory(): Promise<DirectoryScan>;

  /** Read a file's contents as ArrayBuffer */
  readFile(fileItem: FileItem): Promise<FileData>;
}

/**
 * Local filesystem provider using the File System Access API.
 */
export class LocalFileSystem implements FileSystem {
  async scanDirectory(): Promise<DirectoryScan> {
    const picked = await pickDirectory();
    if (!picked.ok) return picked;
    return { ok: true, items: await scanDirectory(picked.handle) };
  }

  async readFile(fileItem: FileItem): Promise<FileData> {
    const file = await fileItem.handle.getFile();
    const data = await file.arrayBuffer();
    return { data, mimeType: fileItem.mimeType, name: fileItem.name };
  }
}

/**
 * Scan a directory handle for file items, detecting each file's MIME type
 * so sidecar grouping can promote the image/video primary of each basename.
 */
export async function scanDirectory(
  directoryHandle: FileSystemDirectoryHandle,
): Promise<Array<FileItem>> {
  const handles: Array<FileSystemFileHandle> = [];

  for await (const handle of directoryHandle.values()) {
    if (handle.kind === "file") {
      handles.push(handle as FileSystemFileHandle);
    }
  }

  const items = await Promise.all(
    handles.map(async (handle) => {
      const file = await handle.getFile();
      const type = await fileTypeFromBlob(file);
      return {
        name: handle.name,
        mimeType: type?.mime,
        size: file.size,
        lastModified: file.lastModified,
        handle,
        sidecars: [],
      } as FileItem;
    }),
  );

  // Group by basename to populate sidecars
  const groups = new Map<string, Array<FileItem>>();
  for (const item of items) {
    const lastDotIndex = item.name.lastIndexOf(".");
    const basename =
      lastDotIndex === -1 ? item.name : item.name.substring(0, lastDotIndex);
    let group = groups.get(basename);
    if (!group) {
      group = [];
      groups.set(basename, group);
    }
    group.push(item);
  }

  const result: Array<FileItem> = [];
  for (const groupItems of groups.values()) {
    let primaryItem: FileItem | undefined;
    let bestScore = -1;
    for (const item of groupItems) {
      // Score: image/video > other
      const score =
        item.mimeType?.startsWith("image/") ||
        item.mimeType?.startsWith("video/")
          ? 2
          : 1;
      if (score > bestScore) {
        bestScore = score;
        primaryItem = item;
      }
    }

    if (!primaryItem) continue;
    const sidecars = groupItems.filter((i) => i !== primaryItem);
    sidecars.sort((a, b) => a.name.localeCompare(b.name));
    primaryItem.sidecars = sidecars;
    result.push(primaryItem);
  }

  result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}

export type DirectoryPick =
  | { readonly ok: true; readonly handle: FileSystemDirectoryHandle }
  | {
      readonly ok: false;
      readonly reason: "unsupported" | "aborted" | "failed";
    };

export type DirectoryScan =
  | { readonly ok: true; readonly items: Array<FileItem> }
  | {
      readonly ok: false;
      readonly reason: "unsupported" | "aborted" | "failed";
    };

/**
 * Ask the browser for a directory. Cancellation is a normal outcome, not an
 * error: the caller decides what to say, this only classifies what happened.
 */
export async function pickDirectory(): Promise<DirectoryPick> {
  if (typeof window === "undefined" || !("showDirectoryPicker" in window)) {
    return { ok: false, reason: "unsupported" };
  }
  try {
    const handle = await window.showDirectoryPicker();
    return { ok: true, handle };
  } catch (error) {
    const aborted =
      error instanceof DOMException && error.name === "AbortError";
    return { ok: false, reason: aborted ? "aborted" : "failed" };
  }
}

/**
 * Default singleton instance. Can be replaced with a remote/cloud provider.
 */
let currentFs: FileSystem | null = null;

export function getFileSystem(): FileSystem {
  if (!currentFs) {
    currentFs = new LocalFileSystem();
  }
  return currentFs;
}
