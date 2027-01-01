import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { Array } from "effect";

/** A piece of a file, in bytes from its start. */
export interface Part {
  readonly offset: number;
  readonly length: number;
}

/** A file, by its place in the bucket and by its name. */
export interface Placed {
  readonly objectKey: string;
  readonly filename: string;
}

export type Contents = Blob | ReadableStream | Uint8Array | string;

/** Where the contents of files are, whoever keeps them. */
export interface Bucket {
  /** The contents, or a part of them. Null where there are none. */
  readonly read: (key: string, part?: Part) => Promise<ReadableStream | null>;
  /** Puts them in their place. When that fails, nothing is there. */
  readonly put: (file: Placed, contents: Contents) => Promise<void>;
  /** What is in the place of one link. */
  readonly keysOf: (transfer: string) => Promise<ReadonlySet<string>>;
  readonly remove: (keys: readonly string[]) => Promise<void>;
}

/** The most keys that R2 deletes at once. */
const MostRemoved = 1000;

/** A bucket of Cloudflare R2. */
export const r2Bucket = (bucket: R2Bucket): Bucket => ({
  read: async (key, part) =>
    (await bucket.get(key, part ? { range: part } : {}))?.body ?? null,
  put: async ({ objectKey, filename }, contents) => {
    await bucket.put(objectKey, contents, {
      httpMetadata: {
        contentType: mediaTypeOf(filename) ?? "application/octet-stream",
      },
    });
  },
  // It lists a thousand, and a link has a hundred at most.
  keysOf: async (transfer) => {
    const { objects } = await bucket.list({ prefix: `${transfer}/` });
    return new Set(objects.map(({ key }) => key));
  },
  remove: async (keys) => {
    for (const some of Array.chunksOf(keys, MostRemoved)) {
      await bucket.delete(some);
    }
  },
});
