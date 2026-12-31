import { Digest } from "@shikanime-studio/std";
import { Effect } from "effect";
import { Hex } from "effect/encoding";
import { typeOfBytes } from "../photos/first-bytes";

/** What a picture is, by nothing but its bytes. */

/** Bytes of the name: enough that no two pictures ever share one. */
const IdBytes = 16;

/** The same for the same picture, on every device. */
export const idOfContents = (contents: BufferSource): Effect.Effect<string> =>
  Effect.map(Digest.sha256(contents), (hash) =>
    Hex.encode(hash.subarray(0, IdBytes)),
  );

/** What browsers write, and all of them read. */
const types: readonly string[] = ["image/webp", "image/png", "image/jpeg"];

/** What kind of picture it is. Nothing for what is none, such as a page. */
export function pictureTypeOf(contents: Uint8Array): string | undefined {
  const { buffer, byteOffset, byteLength } = contents;
  const type = typeOfBytes(new DataView(buffer, byteOffset, byteLength));
  return type !== undefined && types.includes(type) ? type : undefined;
}
