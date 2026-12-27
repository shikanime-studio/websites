import { Schema } from "effect";

/**
 * The people in a photo: where each of them is, and what of them is where. This
 * is found once for a photo, by whoever can, and the engine only draws with it.
 */

/** What a place in a photo can show, in the order the maps have them. */
export const PhotoParts = [
  "face",
  "body",
  "hair",
  "clothes",
  "things",
  "backdrop",
] as const;
export const PhotoPartSchema = Schema.Literals(PhotoParts);
export type PhotoPart = typeof PhotoPartSchema.Type;

/** What a place that is all of one part has for it. */
export const Full = 255;

const Side = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 8192 }));

/** Maps over the whole photo, the right way up and without its crop. */
export const FoundPeopleSchema = Schema.Struct({
  width: Side,
  height: Side,
  /** How many people there are. They are numbered from left to right. */
  count: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 255 })),
  /** For every place whose it is, or whose is nearest. Zero is the first. */
  people: Schema.instanceOf(Uint8Array),
  /** A map for each part, one after the other: how much of it is there. */
  parts: Schema.instanceOf(Uint8Array),
}).check(
  Schema.makeFilter(
    ({ width, height, people, parts }) =>
      (people.length === width * height &&
        parts.length === people.length * PhotoParts.length) ||
      "The maps are not of the size they say",
  ),
);
export type FoundPeople = typeof FoundPeopleSchema.Type;

/** Which people, and what of them. */
export interface Sought {
  /** One of them by number, or `null` for all. */
  readonly person: number | null;
  readonly parts: readonly PhotoPart[];
}

/** How much of what is sought is at each place. The backdrop is nobody's. */
export function coverOfPeople(
  { people, parts, count }: FoundPeople,
  { person, parts: sought }: Sought,
): Uint8Array<ArrayBuffer> {
  const cover = new Uint8Array(people.length);
  PhotoParts.forEach((part, index) => {
    if (!sought.includes(part)) return;
    const start = index * people.length;
    const isOfAll = part === "backdrop" || person === null;
    if (!isOfAll && person >= count) return;
    for (let at = 0; at < cover.length; at++) {
      if (!isOfAll && people[at] !== person) continue;
      cover[at] = Math.min(Full, cover[at]! + parts[start + at]!);
    }
  });
  return cover;
}
