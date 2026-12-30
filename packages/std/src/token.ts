import { Hex } from "effect/encoding";

/** So many random bytes, in hexadecimal. 16 are more than anyone can guess. */
export const make = (bytes: number): string =>
  Hex.encode(crypto.getRandomValues(new Uint8Array(bytes)));
