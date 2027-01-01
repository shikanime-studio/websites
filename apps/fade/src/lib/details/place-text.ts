import type { Point } from "@shikanime-studio/foundation/places/place";
import type { Place } from "@shikanime-studio/images";
import { degreesOf, placeAt } from "@shikanime-studio/images";
import { Result } from "effect";

/** Places as people write them, and as maps give them. */

const Number = String.raw`[-+]?\d{1,3}(?:\.\d+)?`;
const Between = String.raw`(?:\s*[,;]\s*|\s+)`;

/** In the address of a map, what is chosen on it before what is in sight. */
const InAddress: readonly RegExp[] = [
  new RegExp(`!3d(${Number})!4d(${Number})`),
  new RegExp(`[?&]mlat=(${Number})&mlon=(${Number})`),
  new RegExp(
    `[?&](?:q|query|ll|coordinate|center|destination)=(?:loc:)?(${Number}),(${Number})`,
  ),
  new RegExp(`^geo:(${Number}),(${Number})`, "i"),
  new RegExp(`/@(${Number}),(${Number})`),
  new RegExp(String.raw`#map=[\d.]+/(${Number})/(${Number})`),
];
const IsAddress = /^(?:https?:\/\/|geo:)/i;
const Written = new RegExp(`^(${Number})${Between}(${Number})$`);

/** `48,8584 2,2945`, as many languages write numbers. */
const WithCommas = /^([-+]?\d{1,3}),(\d+)[\s;]+([-+]?\d{1,3}),(\d+)$/;

const Degrees = String.raw`(\d{1,3}(?:\.\d+)?)\s*°?\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|″|”|'')\s*)?`;
/** `48°51'30"N 2°17'40"E`, or `48.8584 N, 2.2945 E`. */
const WithSides = new RegExp(
  `^${Degrees}([NS])(?:${Between})?${Degrees}([EW])$`,
  "i",
);

/** A link that was cut in the middle of a letter is read as it is. */
const decoded = (text: string): string =>
  Result.getOrElse(
    Result.try(() => decodeURIComponent(text)),
    () => text,
  );

const numbersIn = (pattern: RegExp, text: string): Place | null => {
  const [, latitude, longitude] = pattern.exec(text) ?? [];
  if (latitude === undefined || longitude === undefined) return null;
  return placeAt(+latitude, +longitude);
};

const inAddress = (address: string): Place | null =>
  InAddress.map((pattern) => numbersIn(pattern, address)).find(
    (place) => place !== null,
  ) ?? null;

function withSides(text: string): Place | null {
  const found = WithSides.exec(text);
  if (!found) return null;
  const sizes = found.map((part = "0") => +part);
  const north = degreesOf(sizes.slice(1, 4));
  const east = degreesOf(sizes.slice(5, 8));
  return placeAt(
    found[4]?.toUpperCase() === "S" ? -north : north,
    found[8]?.toUpperCase() === "W" ? -east : east,
  );
}

/** The place that a text or a link to a map means, or nothing. */
export function placeOf(typed: string): Place | null {
  const text = typed.trim();
  if (IsAddress.test(text)) return inAddress(decoded(text));
  const plain = text.replace(WithCommas, "$1.$2 $3.$4");
  return numbersIn(Written, plain) ?? withSides(text);
}

/** The same in every language, so that it can be pasted anywhere. */
export const textOfPlace = ({ latitude, longitude }: Place): string =>
  `${latitude}, ${longitude}`;

/** Where Google Maps shows it, in its app on a phone that has it. */
export const mapOf = ({ latitude, longitude }: Place): string =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

/** The pin of a place on a map. */
export const pinOf = ({ latitude, longitude }: Place): Point => ({
  ...{ lat: latitude, lng: longitude },
});

/** About a decimeter, which no one puts a pin closer than. */
const PinDigits = 6;

/** Where a pin was put, as someone would type it. */
export const textOfPin = ({ lat, lng }: Point): string =>
  `${lat.toFixed(PinDigits)}, ${lng.toFixed(PinDigits)}`;
