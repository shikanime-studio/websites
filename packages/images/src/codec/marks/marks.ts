import type { XmpDamaged } from "../../errors";
import type { XmpValue } from "./write-xmp";
import { Result, Schema } from "effect";
import { readXmp } from "./xmp";

/**
 * What someone thinks of a photo, as photo apps write it in a file. Stars have
 * a field in XMP, and one in EXIF that Windows made up. The rest is only in XMP.
 */

export const StarCounts = [0, 1, 2, 3, 4, 5] as const;
export type StarCount = (typeof StarCounts)[number];

export const Flags = ["picked", "unmarked", "rejected"] as const;
export type Flag = (typeof Flags)[number];

/** Only what the file says. No stars said is not the same as zero stars. */
export interface Marks {
  readonly stars?: StarCount;
  readonly flag?: Flag;
}

export const RatingTagId = 0x4746;
export const RatingPercentTagId = 0x4749;

const Xmp = "http://ns.adobe.com/xap/1.0/";
const DynamicMedia = "http://ns.adobe.com/xmp/1.0/DynamicMedia/";
export const RatingName = `${Xmp}Rating`;
export const PickName = `${DynamicMedia}pick`;
export const GoodName = `${DynamicMedia}good`;
/** What Windows shows in place of stars, where it wrote that before. */
const Microsoft = "http://ns.microsoft.com/photo/1.0/";
export const PercentName = `${Microsoft}Rating`;

const isStarCount = Schema.is(Schema.Literals(StarCounts));
/** Apps write whole stars, but the field may hold a part of one. */
const wholeStars = (value: number): StarCount | undefined => {
  const stars = Math.round(value);
  return isStarCount(stars) ? stars : undefined;
};

/** The standard has this in the place of stars. */
const Rejected = -1;

/** As Lightroom Classic writes it since 13.2. */
const FlagsByPick: ReadonlyMap<string, Flag> = new Map([
  ["1", "picked"],
  ["0", "unmarked"],
  ["-1", "rejected"],
]);
const FlagsByGood: ReadonlyMap<string, Flag> = new Map([
  ["true", "picked"],
  ["false", "rejected"],
]);

const marks = (
  stars: StarCount | undefined,
  flag: Flag | undefined,
): Marks => ({
  ...(stars !== undefined && { stars }),
  ...(flag !== undefined && { flag }),
});

function marksIn(values: ReadonlyMap<string, string>): Marks {
  const written = values.get(RatingName);
  const rating = written ? Number(written) : Number.NaN;
  const flag =
    FlagsByPick.get(values.get(PickName) ?? "") ??
    FlagsByGood.get(values.get(GoodName)?.toLowerCase() ?? "");
  // Whoever writes this does not know the flag, and may have left an old one.
  if (rating === Rejected) return marks(undefined, "rejected");
  return marks(wholeStars(rating), flag);
}

/** Of an XMP packet, which is in a photo or in the file beside it. */
export const marksOfXmp = (xml: string): Result.Result<Marks, XmpDamaged> =>
  Result.map(readXmp(xml), marksIn);

/** One to five stars in percent, as Windows spreads them. */
const Percents = [1, 25, 50, 75, 99] as const;

/** Of the tags of EXIF, by their ids. */
export function marksOfExif(tags: ReadonlyMap<number, unknown>): Marks {
  const rating = tags.get(RatingTagId);
  if (typeof rating === "number") return marks(wholeStars(rating), undefined);
  const percent = tags.get(RatingPercentTagId);
  if (typeof percent !== "number" || percent > 100) return {};
  const stars = Percents.filter((least) => percent >= least).length;
  return marks(wholeStars(stars), undefined);
}

/** As Windows writes it. */
export const percentOf = (stars: StarCount): number => Percents[stars - 1] ?? 0;

const Picks = { picked: "1", unmarked: "0", rejected: "-1" } as const;
const Goods = { picked: "True", unmarked: null, rejected: "False" } as const;

/** What to write in XMP for marks to change, where these values are now. */
export function valuesOfMarks(
  values: ReadonlyMap<string, string>,
  change: Marks,
): readonly XmpValue[] {
  // It takes the place of stars, so neither can change alone.
  const isRejected = Number(values.get(RatingName) || Number.NaN) === Rejected;
  const stars = change.stars ?? (isRejected && change.flag ? 0 : undefined);
  const flag = change.flag ?? (isRejected ? "rejected" : undefined);
  const xmp = { namespace: Xmp, prefix: "xmp" };
  const media = { namespace: DynamicMedia, prefix: "xmpDM" };
  const windows = { namespace: Microsoft, prefix: "MicrosoftPhoto" };
  const hasPercent = values.has(PercentName);
  return [
    ...(stars === undefined
      ? []
      : [{ ...xmp, name: "Rating", value: `${stars}` }]),
    ...(stars === undefined || !hasPercent
      ? []
      : [{ ...windows, name: "Rating", value: `${percentOf(stars)}` }]),
    ...(flag === undefined
      ? []
      : [
          { ...media, name: "pick", value: Picks[flag] },
          { ...media, name: "good", value: Goods[flag] },
        ]),
  ];
}

/** What the first says, and the second where the first says nothing. */
export const eitherMarks = (first: Marks, second: Marks): Marks => ({
  ...second,
  ...first,
});
