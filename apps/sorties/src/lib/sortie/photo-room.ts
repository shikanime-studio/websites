import { Schema } from "effect";

const GiB = 1024 ** 3;

/**
 * How many bytes of photos Sorties keeps: for one person, and for everyone
 * together. Cloudflare bills what is kept past 10 GB and offers no limit of its
 * own, and Transfert keeps files there too.
 */
export const photoRoom = { person: GiB, everyone: 3 * GiB } as const;

/** Whose room has no place for one more photo. */
export const PhotoRoom = Schema.Literals(["person", "everyone"]);
export type FullRoom = (typeof PhotoRoom)["Type"];

/** The photo was not kept, as there is no room for it. */
export class NoRoomForPhoto extends Schema.TaggedError<NoRoomForPhoto>()(
  "NoRoomForPhoto",
  { room: PhotoRoom },
) {}
