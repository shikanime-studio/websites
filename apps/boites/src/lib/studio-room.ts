import { Option, Schema } from "effect";

const Bytes = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/**
 * What the studio's storage holds for everyone together, from the settings.
 * Cloudflare bills what is past its free part and has no limit of its own, so
 * without a number that can be read, nothing new is taken.
 */
export const studioRoom = (setting: unknown): number =>
  Option.getOrElse(Schema.decodeUnknownOption(Bytes)(setting), () => 0);
