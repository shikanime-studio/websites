import { freeName } from "@shikanime-studio/vfs";
import { Zip, ZipPassThrough } from "fflate";

type Bytes = Uint8Array<ArrayBuffer>;

export interface ZippedFile {
  readonly name: string;
  /** What is in it, or null when it is not there after all. */
  readonly open: () => Promise<ReadableStream<Uint8Array> | null>;
}

async function* partsOf(files: readonly ZippedFile[]): AsyncGenerator<Bytes> {
  const ready: Bytes[] = [];
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    // The next chunk that comes in may use the same memory.
    ready.push(new Uint8Array(chunk));
  });
  const taken = new Set<string>();
  for (const { name, open } of files) {
    const contents = await open();
    if (!contents) continue;
    const free = freeName(name, taken);
    taken.add(free);
    // Photos and videos are packed already, so nothing is gained by trying.
    const entry = new ZipPassThrough(free);
    zip.add(entry);
    const reader = contents.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        entry.push(value);
        yield* ready.splice(0);
      }
      entry.push(new Uint8Array(), true);
    } finally {
      // After its end this does nothing, and before it stops the reading.
      await reader.cancel();
    }
  }
  zip.end();
  yield* ready.splice(0);
}

/**
 * The files as one zip, made while it is sent: together they can be larger than
 * the memory of a Worker.
 */
export function zipOf(files: readonly ZippedFile[]): ReadableStream<Bytes> {
  const parts = partsOf(files);
  return new ReadableStream<Bytes>({
    async pull(controller) {
      const { done, value } = await parts.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    async cancel() {
      await parts.return(undefined);
    },
  });
}
