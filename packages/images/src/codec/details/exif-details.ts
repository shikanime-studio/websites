import type { ExifChanges, TagChanges, TagValue } from "../exif/exif-edit";
import type { Tags } from "../tiff-directory";
import type { SaidDetails } from "./details";
import type { Axis, Place } from "./place";
import {
  AsciiExifType,
  ByteExifType,
  DateTimeOriginalTagId,
  ExifOffsetTagId,
  LittleEndianness,
  RationalExifType,
} from "../exif/exif";
import { readDirectory } from "../tiff-directory";
import { momentOf, tidyDetails } from "./details";
import { degreesOf, placeAt, sideOf, Sides } from "./place";

/** What EXIF has of the details of a photo, which is not all of them. */

const PlaceTag = 0x8825;
const TextTags = {
  description: 0x010e,
  author: 0x013b,
  copyright: 0x8298,
} as const;
const Gps = { version: 0, latitude: 2, longitude: 4 } as const;
/** The letter for a side stands before its degrees. */
const sideTag = (axis: Axis): number => Gps[axis] - 1;

/** A photo may have a long description, and a damaged one a longer list. */
const Longest = 0xffff;

/** Most often UTF-8, though only ASCII was foreseen. */
function decodeText(bytes: readonly number[]): string {
  const end = bytes.indexOf(0);
  const text = Uint8Array.from(end === -1 ? bytes : bytes.slice(0, end));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(text);
  } catch {
    return new TextDecoder("latin1").decode(text);
  }
}

interface Exif {
  readonly main: Tags;
  readonly camera: Tags;
  readonly place: Tags;
}

const nothing: Tags = new Map();

/** A directory as far as it can be read. */
function tagsAt(view: DataView, start: number | undefined, isLittle: boolean) {
  if (!start) return nothing;
  try {
    return readDirectory(view, start, { isLittle, longest: Longest }).tags;
  } catch {
    return nothing;
  }
}

function openExif(tiff: Uint8Array): Exif {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  if (tiff.length < 8) {
    return { main: nothing, camera: nothing, place: nothing };
  }
  const isLittle = view.getUint16(0) === LittleEndianness;
  const main = tagsAt(view, view.getUint32(4, isLittle), isLittle);
  return {
    main,
    camera: tagsAt(view, main.get(ExifOffsetTagId)?.[0], isLittle),
    place: tagsAt(view, main.get(PlaceTag)?.[0], isLittle),
  };
}

function degreesIn(place: Tags, axis: Axis): number {
  const size = degreesOf(place.get(Gps[axis]) ?? [Number.NaN]);
  const side = decodeText(place.get(sideTag(axis)) ?? []).trim();
  return side === Sides[axis][1] ? -size : size;
}

const WrittenMoment = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)$/;

const momentIn = (camera: Tags): string | undefined =>
  momentOf(
    decodeText(camera.get(DateTimeOriginalTagId) ?? [])
      .trim()
      .replace(WrittenMoment, "$1-$2-$3T$4"),
  );

/** What EXIF says. A damaged one says less, and no error. */
export function detailsInExif(tiff: Uint8Array): SaidDetails {
  const { main, camera, place } = openExif(tiff);
  const textAt = (tag: number) => decodeText(main.get(tag) ?? []).trim();
  const [description, author, copyright] = [
    textAt(TextTags.description),
    textAt(TextTags.author),
    textAt(TextTags.copyright),
  ];
  const takenAt = momentIn(camera);
  const where = placeAt(
    degreesIn(place, "latitude"),
    degreesIn(place, "longitude"),
  );
  // Cameras write fields with nothing in them, which says nothing.
  return tidyDetails({
    ...(description && { description }),
    ...(author && { author }),
    ...(copyright && { copyright }),
    ...(takenAt && { takenAt }),
    ...(where && { place: where }),
  });
}

const textValue = (text: string): TagValue | null => {
  if (text === "") return null;
  const bytes = new TextEncoder().encode(`${text}\0`);
  return { type: AsciiExifType, count: bytes.length, bytes };
};

/** To a ten thousandth of a second, which is some millimeters. */
const Parts = 10_000;

/** Degrees, minutes and seconds, each as a fraction. */
function degreesValue(degrees: number, isLittle: boolean): TagValue {
  const parts = Math.round(Math.abs(degrees) * 3600 * Parts);
  const seconds = Math.floor(parts / Parts);
  const fractions = [
    [Math.floor(seconds / 3600), 1],
    [Math.floor(seconds / 60) % 60, 1],
    [parts % (60 * Parts), Parts],
  ].flat();
  const bytes = new Uint8Array(fractions.length * 4);
  const view = new DataView(bytes.buffer);
  fractions.forEach((part, i) => view.setUint32(i * 4, part, isLittle));
  return { type: RationalExifType, count: 3, bytes };
}

const version: TagValue = {
  ...{ type: ByteExifType, count: 4 },
  bytes: Uint8Array.of(2, 3, 0, 0),
};

const axisTags = (place: Place, axis: Axis, isLittle: boolean) =>
  [
    [sideTag(axis), textValue(sideOf(axis, place[axis]))],
    [Gps[axis], degreesValue(place[axis], isLittle)],
  ] as const;

/** Only where it was, as all else was said of another place. */
const placeTags = (place: Place, isLittle: boolean): TagChanges =>
  new Map([
    [Gps.version, version],
    ...axisTags(place, "latitude", isLittle),
    ...axisTags(place, "longitude", isLittle),
  ]);

const cameraMoment = (moment: string): string =>
  moment.replaceAll("-", ":").replace("T", " ");

/** How to change EXIF so that it says this, as far as it has a tag for it. */
export function exifOfDetails(
  { description, author, copyright, takenAt, place }: SaidDetails,
  isLittle: boolean,
): ExifChanges {
  const texts = [
    [TextTags.description, description],
    [TextTags.author, author],
    [TextTags.copyright, copyright],
  ] as const;
  return {
    main: new Map(
      texts.flatMap(([tag, text]) =>
        text === undefined ? [] : [[tag, textValue(text)] as const],
      ),
    ),
    subs: [
      ...(takenAt === undefined
        ? []
        : [
            {
              ...{ pointer: ExifOffsetTagId, how: "part" as const },
              tags: new Map([
                [DateTimeOriginalTagId, textValue(cameraMoment(takenAt))],
              ]),
            },
          ]),
      ...(place === undefined
        ? []
        : [
            {
              ...{ pointer: PlaceTag, how: "whole" as const },
              tags: place && placeTags(place, isLittle),
            },
          ]),
    ],
  };
}
