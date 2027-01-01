import type { XmpList, XmpValue } from "../marks/write-xmp";
import type { Written } from "../marks/xmp";
import { Schema } from "effect";
import { degreesOfXmp, placeAt, PlaceSchema, xmpOfDegrees } from "./place";

/**
 * What a file says of a photo in words, and when and where it was taken. Each
 * has a field in XMP, and most have one in EXIF.
 */

/** On the clock of the place, as cameras have it. */
const Moment = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/;

export const DetailsSchema = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  keywords: Schema.Array(Schema.String),
  /** Several are set apart by a semicolon. */
  author: Schema.String,
  copyright: Schema.String,
  /** Nothing in it for a camera whose clock was never set. */
  takenAt: Schema.Union([
    Schema.Literal(""),
    Schema.String.check(Schema.isPattern(Moment)),
  ]),
  place: Schema.NullOr(PlaceSchema),
  city: Schema.String,
  country: Schema.String,
});
export type Details = typeof DetailsSchema.Type;

/** Only what is said. An empty one is said to be none. */
export const SaidDetailsSchema = Schema.Struct({
  title: Schema.optionalKey(DetailsSchema.fields.title),
  description: Schema.optionalKey(DetailsSchema.fields.description),
  keywords: Schema.optionalKey(DetailsSchema.fields.keywords),
  author: Schema.optionalKey(DetailsSchema.fields.author),
  copyright: Schema.optionalKey(DetailsSchema.fields.copyright),
  takenAt: Schema.optionalKey(DetailsSchema.fields.takenAt),
  place: Schema.optionalKey(DetailsSchema.fields.place),
  city: Schema.optionalKey(DetailsSchema.fields.city),
  country: Schema.optionalKey(DetailsSchema.fields.country),
});
export type SaidDetails = typeof SaidDetailsSchema.Type;

export const NoDetails: Details = {
  ...{ title: "", description: "", keywords: [], author: "", copyright: "" },
  ...{ takenAt: "", place: null, city: "", country: "" },
};

const isSame = Schema.toEquivalence(DetailsSchema);

/** Whether these details have all that is said. */
export const saysDetails = (details: Details, said: SaidDetails): boolean =>
  isSame({ ...details, ...said }, details);

/** XML has no place for these. */
const NotText = /(?![\t\n\r])\p{Cc}|[\uFFFE\uFFFF\p{Cs}]/gu;
/** The ends of lines of other systems. */
const LineEnd = /\r\n?/g;
const inLines = (text: string): string =>
  text.replace(NotText, "").replace(LineEnd, "\n").trim();

const Room = /\s+/g;
/** In one line, as others would only show the first. */
const inLine = (text: string): string => inLines(text).replace(Room, " ");

/** Each once, and none that is empty. */
const keywordsOf = (texts: readonly string[]): readonly string[] => [
  ...new Set(texts.map(inLine).filter(Boolean)),
];

const authorsIn = (text: string): readonly string[] =>
  keywordsOf(text.split(";"));

/** As every file can hold them, and as they are read again. */
export const tidyDetails = (said: SaidDetails): SaidDetails => {
  const { title, description, keywords, author, copyright, city } = said;
  const { place, country } = said;
  return {
    ...said,
    ...(title !== undefined && { title: inLine(title) }),
    ...(description !== undefined && {
      description: inLines(description),
    }),
    ...(keywords && { keywords: keywordsOf(keywords) }),
    ...(author !== undefined && { author: authorsIn(author).join("; ") }),
    ...(copyright !== undefined && { copyright: inLine(copyright) }),
    ...(city !== undefined && { city: inLine(city) }),
    ...(country !== undefined && { country: inLine(country) }),
    ...(place && { place: placeAt(place.latitude, place.longitude) }),
  };
};

const Dublin = { namespace: "http://purl.org/dc/elements/1.1/", prefix: "dc" };
const Photoshop = {
  ...{ namespace: "http://ns.adobe.com/photoshop/1.0/", prefix: "photoshop" },
};
const Exif = { namespace: "http://ns.adobe.com/exif/1.0/", prefix: "exif" };

/** The texts that XMP has a list for, and the one that EXIF calls so. */
const Lists = {
  title: { ...Dublin, name: "title", list: "Alt" },
  description: { ...Dublin, name: "description", list: "Alt" },
  copyright: { ...Dublin, name: "rights", list: "Alt" },
  author: { ...Dublin, name: "creator", list: "Seq" },
  keywords: { ...Dublin, name: "subject", list: "Bag" },
} as const satisfies Partial<Record<keyof Details, Omit<XmpList, "items">>>;

const Texts = {
  city: { ...Photoshop, name: "City" },
  country: { ...Photoshop, name: "Country" },
} as const;

/** The first is the one to write where there is none. */
const Dates = [
  { ...Photoshop, name: "DateCreated" },
  { ...Exif, name: "DateTimeOriginal" },
] as const;
const Latitude = { ...Exif, name: "GPSLatitude" };
const Longitude = { ...Exif, name: "GPSLongitude" };
/** How high another place was says nothing of a new one. */
const Heights = ["GPSAltitude", "GPSAltitudeRef"].map((name) => ({
  ...Exif,
  name,
}));

type Name = Pick<XmpValue, "namespace" | "prefix" | "name">;
type AllWritten = ReadonlyMap<string, Written>;
const at = (written: AllWritten, { namespace, name }: Name) =>
  written.get(namespace + name);

/** Of a list or a single value. Nothing when the packet does not have it. */
function textsAt(all: AllWritten, name: Name): readonly string[] | undefined {
  const written = at(all, name);
  if (!written) return undefined;
  const { items, value } = written;
  return items.length > 0 ? items.map((item) => item.value) : [value];
}

/** The text that is for everyone, or the first. */
function textAt(all: AllWritten, name: Name): string | undefined {
  const items = at(all, name)?.items;
  const everyone = items?.find(({ isDefault }) => isDefault);
  return everyone?.value ?? textsAt(all, name)?.[0];
}

const WrittenMoment = /^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)(:\d\d)?/;

/** Without its time zone: cameras most often say none. */
export function momentOf(text: string): string | undefined {
  const [, day, minutes, seconds = ":00"] = WrittenMoment.exec(text) ?? [];
  if (day === undefined) return undefined;
  const moment = `${day}T${minutes}${seconds}`;
  // A clock that was never set says zeros, and a damaged file anything.
  return Number.isNaN(Date.parse(`${moment}Z`)) ? undefined : moment;
}

const dateIn = (written: AllWritten): string | undefined =>
  Dates.map((name) => momentOf(textAt(written, name) ?? "")).find(Boolean);

/** Nothing when it can't be read. An empty one says that there is none. */
function placeIn(written: AllWritten): Details["place"] | undefined {
  const latitude = textAt(written, Latitude);
  const longitude = textAt(written, Longitude);
  if (latitude === undefined || longitude === undefined) return undefined;
  if (latitude === "" && longitude === "") return null;
  const [north, east] = [
    degreesOfXmp("latitude", latitude),
    degreesOfXmp("longitude", longitude),
  ];
  if (north === null || east === null) return undefined;
  return placeAt(north, east) ?? undefined;
}

const defined = <A extends object>(values: A) =>
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  );

const readSaid = Schema.decodeUnknownSync(SaidDetailsSchema);

/** What a packet says, by its values. */
export const detailsInXmp = (written: AllWritten): SaidDetails =>
  tidyDetails(
    readSaid(
      defined({
        title: textAt(written, Lists.title),
        description: textAt(written, Lists.description),
        copyright: textAt(written, Lists.copyright),
        author: textsAt(written, Lists.author)?.join("; "),
        keywords: textsAt(written, Lists.keywords),
        city: textAt(written, Texts.city),
        country: textAt(written, Texts.country),
        takenAt: dateIn(written),
        place: placeIn(written),
      }),
    ),
  );

/** How to write in a packet what is there no more. */
interface Writing {
  /**
   * `gone` takes it out. `empty` says that there is none, for a packet beside a
   * file that still has one.
   */
  readonly none: "gone" | "empty";
  /** Where EXIF has the date and the place, they change only if they are here. */
  readonly isInExif: boolean;
}

const listsFor = (
  said: SaidDetails,
  { none }: Writing,
): ReadonlyArray<XmpList> => {
  const items = (texts: readonly string[]) =>
    texts.length === 0 && none === "empty" ? [""] : texts;
  const text = (value: string) => items(value === "" ? [] : [value]);
  const { title, description, copyright, author, keywords } = said;
  return [
    ...(title === undefined ? [] : [{ ...Lists.title, items: text(title) }]),
    ...(description === undefined
      ? []
      : [{ ...Lists.description, items: text(description) }]),
    ...(copyright === undefined
      ? []
      : [{ ...Lists.copyright, items: text(copyright) }]),
    ...(author === undefined
      ? []
      : [{ ...Lists.author, items: items(authorsIn(author)) }]),
    ...(keywords ? [{ ...Lists.keywords, items: items(keywords) }] : []),
  ];
};

const placeFor = (
  written: AllWritten,
  place: Details["place"],
  { none, isInExif }: Writing,
): readonly XmpValue[] => {
  const heights = Heights.map((name) => ({ ...name, value: null }));
  const isHere = at(written, Latitude) || at(written, Longitude);
  const nothing = none === "empty" ? "" : null;
  if (isInExif && !isHere) return heights;
  return [
    ...heights,
    {
      ...Latitude,
      value: place ? xmpOfDegrees("latitude", place.latitude) : nothing,
    },
    {
      ...Longitude,
      value: place ? xmpOfDegrees("longitude", place.longitude) : nothing,
    },
  ];
};

const dateFor = (
  written: AllWritten,
  takenAt: string,
  { none, isInExif }: Writing,
): readonly XmpValue[] => {
  const here = Dates.filter((name) => at(written, name));
  const names = here.length > 0 || isInExif ? here : Dates.slice(0, 1);
  const value = takenAt === "" && none === "gone" ? null : takenAt;
  return names.map((name) => ({ ...name, value }));
};

/** What to write in a packet with these values, so that it says this. */
export function valuesOfDetails(
  written: AllWritten,
  said: SaidDetails,
  how: Writing,
): ReadonlyArray<XmpValue | XmpList> {
  const { city, country, takenAt, place } = said;
  const text = (value: string) =>
    value === "" && how.none === "gone" ? null : value;
  return [
    ...listsFor(said, how),
    ...(city === undefined ? [] : [{ ...Texts.city, value: text(city) }]),
    ...(country === undefined
      ? []
      : [{ ...Texts.country, value: text(country) }]),
    ...(takenAt === undefined ? [] : dateFor(written, takenAt, how)),
    ...(place === undefined ? [] : placeFor(written, place, how)),
  ];
}
