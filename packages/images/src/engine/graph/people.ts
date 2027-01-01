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

/** What of a face can be told from its outlines. It lies over the parts above. */
export const FaceParts = [
  "eyes",
  "irises",
  "brows",
  "lids",
  "lashLine",
  "underEyes",
  "cheeks",
  "hollows",
  "lips",
  "teeth",
  "hairline",
  "neck",
] as const;
export type FacePart = (typeof FaceParts)[number];

/** What of hands can be told from their outlines, once those are looked for. */
export const HandParts = ["hands", "nails"] as const;
export type HandPart = (typeof HandParts)[number];

/** All that a mask of people can be for. */
export const PeopleParts = [...PhotoParts, ...FaceParts, ...HandParts] as const;
export const PeoplePartSchema = Schema.Literals(PeopleParts);
export type PeoplePart = typeof PeoplePartSchema.Type;

/** What a place that is all of one part has for it. */
export const Full = 255;

/** The most points that one outline has. */
export const MostPoints = 64;

const PointSchema = Schema.Tuple([Schema.Finite, Schema.Finite]);

/** A part of someone's face or hands, drawn as finely as the photo is. */
export const OutlineSchema = Schema.Struct({
  /** Whose it is, by number. */
  person: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 254 })),
  part: Schema.Literals([...FaceParts, ...HandParts]),
  /** How far it fades out to each side of the line, in heights of the photo. */
  soft: Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 })),
  /**
   * Closed lines, as fractions of the photo. What is in two of them is out
   * again, so that lips can go around a mouth.
   */
  loops: Schema.Array(Schema.Array(PointSchema)),
}).check(
  Schema.makeFilter(
    ({ loops }) =>
      loops.reduce((sum, { length }) => sum + length, 0) <= MostPoints ||
      "An outline has too many points",
  ),
);
export type Outline = typeof OutlineSchema.Type;

/** The most points that the edge of a face has. */
export const MostEdge = 32;

const PairSchema = Schema.Tuple([PointSchema, PointSchema]);

/**
 * Where the features of someone's face are, as fractions of the photo. Of two,
 * the first is the one on the left when the face is upright.
 */
export const FaceSchema = Schema.Struct({
  /** Whose it is, by number. */
  person: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 254 })),
  /** The top of the forehead, and the tip of the chin. */
  forehead: PointSchema,
  chin: PointSchema,
  /** The middle of each eye, both sides of the nose, and the corners of the mouth. */
  eyes: PairSchema,
  nose: PairSchema,
  mouth: PairSchema,
  /** From beside one eye along the cheek and around the chin to the other. */
  edge: Schema.Array(PointSchema).check(
    Schema.isMinLength(3),
    Schema.isMaxLength(MostEdge),
  ),
});
export type Face = typeof FaceSchema.Type;

/** What of a body has sides to push. */
export const BodyParts = [
  "shoulders",
  "waist",
  "hips",
  "arms",
  "legs",
] as const;
export type BodyPart = (typeof BodyParts)[number];

/** The most places of one body that are measured. */
export const MostSections = 40;

/** How wide someone's body is at some places of it, as fractions of the photo. */
export const BodySchema = Schema.Struct({
  /** Whose it is, by number. */
  person: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 254 })),
  sections: Schema.Array(
    Schema.Struct({
      part: Schema.Literals(BodyParts),
      /** Both sides of it. The first is on the left when it is upright. */
      sides: PairSchema,
    }),
  ).check(Schema.isMaxLength(MostSections)),
});
export type Body = typeof BodySchema.Type;
export type Section = Body["sections"][number];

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
  /**
   * What the faces have, for those that show well enough. And what the hands
   * have, once those were looked for as well.
   */
  outlines: Schema.Array(OutlineSchema),
  /** The same faces, by their features. */
  faces: Schema.Array(FaceSchema),
  /** Their bodies, once those were looked for as well. */
  bodies: Schema.Array(BodySchema),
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
  readonly parts: readonly PeoplePart[];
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

/** The outlines of what is sought. */
export const outlinesOf = (
  { outlines }: Pick<FoundPeople, "outlines">,
  { person, parts }: Sought,
): readonly Outline[] =>
  outlines.filter(
    (outline) =>
      parts.includes(outline.part) &&
      (person === null || outline.person === person),
  );
