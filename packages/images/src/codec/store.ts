import { usualMoved } from "../usual";

/**
 * Synchronous, random-access bytes. The method names and shapes are those of
 * `FileSystemSyncAccessHandle`, so a handle from the origin private file system
 * is a `ByteStore` as is, and a write lands on disk at its offset.
 */
export interface ByteStore {
  getSize: () => number;
  read: (buffer: Uint8Array<ArrayBuffer>, options: { at: number }) => number;
  write: (buffer: Uint8Array<ArrayBuffer>, options: { at: number }) => number;
  truncate: (size: number) => void;
  flush: () => void;
  close: () => void;
}

/** The same contract over memory, for tests and for hosts without OPFS. */
export function createMemoryStore(initial: Uint8Array): ByteStore {
  let bytes = new Uint8Array(initial);
  const resize = (size: number) => {
    const next = new Uint8Array(size);
    next.set(bytes.subarray(0, size));
    bytes = next;
  };
  return {
    getSize: () => bytes.length,
    read: (buffer, { at }) => {
      const chunk = bytes.subarray(at, at + buffer.length);
      buffer.set(chunk);
      return chunk.length;
    },
    write: (buffer, { at }) => {
      if (at + buffer.length > bytes.length) resize(at + buffer.length);
      bytes.set(buffer, at);
      return buffer.length;
    },
    truncate: resize,
    flush: () => {},
    close: () => {},
  };
}

/** `memmove` for a store: overlapping ranges are copied in the safe direction. */
export function moveBytes(
  store: ByteStore,
  from: number,
  to: number,
  length: number,
  { chunk: most = usualMoved }: { readonly chunk?: number } = {},
): void {
  if (from === to || length <= 0) return;
  const chunk = new Uint8Array(Math.min(most, length));
  let done = 0;
  while (done < length) {
    const size = Math.min(chunk.length, length - done);
    // Moving right overwrites the source's tail first, so start from the end.
    const at = to > from ? length - done - size : done;
    const part = chunk.subarray(0, size);
    readExactly(store, part, from + at);
    writeExactly(store, part, to + at);
    done += size;
  }
}

export function readExactly(
  store: ByteStore,
  buffer: Uint8Array<ArrayBuffer>,
  at: number,
): void {
  const count = store.read(buffer, { at });
  if (count !== buffer.length) {
    throw new RangeError(`read ${count} of ${buffer.length} bytes at ${at}`);
  }
}

export function writeExactly(
  store: ByteStore,
  buffer: Uint8Array<ArrayBuffer>,
  at: number,
): void {
  const count = store.write(buffer, { at });
  if (count !== buffer.length) {
    throw new Error(`wrote ${count} of ${buffer.length} bytes at ${at}`);
  }
}
