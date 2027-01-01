import type { Bytes } from "./bytes";
import { GainOffset } from "../engine/passes/deliver";
import { concat, latin, u16, u32 } from "./bytes";
import { App2, fitsXmp, segment, withSegments, xmpSegment } from "./jpeg";

/**
 * A JPEG with room above white: a photo that every program can show, then a
 * smaller picture of how much brighter each place is. A program that knows of it
 * shows both together, as bright as its screen can. It is said in the two ways
 * that there are, that of Adobe and Google (Ultra HDR) and that of the standard
 * (ISO 21496-1), since some programs know only one.
 */

const Isolated = latin("urn:iso:std:iso:ts:21496:-1\0");

const describe = (spaces: string, attributes: string, inside = "") =>
  `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:hdrgm="http://ns.adobe.com/hdr-gain-map/1.0/" ${spaces} hdrgm:Version="1.0" ${attributes}>${inside}</rdf:Description></rdf:RDF></x:xmpmeta>`;

const item = (attributes: string) =>
  `<rdf:li rdf:parseType="Resource"><Container:Item ${attributes} Item:Mime="image/jpeg"/></rdf:li>`;

/** In the photo: that the other picture follows, and how long it is. */
const photoNote = (length: number) =>
  describe(
    'xmlns:Container="http://ns.google.com/photos/1.0/container/" xmlns:Item="http://ns.google.com/photos/1.0/container/item/"',
    "",
    `<Container:Directory><rdf:Seq>${item('Item:Semantic="Primary"')}${item(
      `Item:Semantic="GainMap" Item:Length="${length}"`,
    )}</rdf:Seq></Container:Directory>`,
  );

/** In the other picture: what its numbers are. */
const mapNote = (headroom: number) =>
  describe(
    "",
    [
      'hdrgm:GainMapMin="0"',
      `hdrgm:GainMapMax="${headroom}"`,
      'hdrgm:Gamma="1"',
      `hdrgm:OffsetSDR="${GainOffset}"`,
      `hdrgm:OffsetHDR="${GainOffset}"`,
      'hdrgm:HDRCapacityMin="0"',
      `hdrgm:HDRCapacityMax="${headroom}"`,
      'hdrgm:BaseRenditionIsHDR="False"',
    ].join(" "),
  );

const Parts = 1000;
const fraction = (value: number) => u32(Math.round(value * Parts), Parts);

/** The same for programs that go by the standard. */
const standardNote = (headroom: number): Bytes =>
  concat(
    u16(0, 0),
    // One gain for all colors to be read by, in the colors of the photo.
    Uint8Array.of(0x40),
    ...[fraction(0), fraction(headroom)],
    ...[fraction(0), fraction(headroom), fraction(1)],
    ...[u32(1, 1 / GainOffset), u32(1, 1 / GainOffset)],
  );

const IndexHeader = latin("MPF\0");

/** Where the pictures of a file are (CIPA DC-007), from this index on. */
const index = (photoLength: number, mapAt: number, mapLength: number): Bytes =>
  segment(
    App2,
    IndexHeader,
    concat(latin("MM"), u16(42), u32(8), u16(3)),
    concat(u16(0xb000, 7), u32(4), latin("0100")),
    concat(u16(0xb001, 4), u32(1, 2)),
    // Two pictures of 16 bytes, after this directory.
    concat(u16(0xb002, 7), u32(32, 50), u32(0)),
    concat(u32(0x030000, photoLength, 0), u16(0, 0)),
    concat(u32(0, mapLength, mapAt), u16(0, 0)),
  );

export interface GainMapped {
  /** What is seen without the map. */
  readonly photo: Bytes;
  readonly map: Bytes;
  /** The most stops above white that the map says. */
  readonly headroom: number;
  /** What else goes in the photo. */
  readonly segments: ReadonlyArray<Bytes | null>;
  /** Adds to what the photo says in XMP, of which it can have only one. */
  readonly describe?: (packet: Bytes) => Bytes;
}

export function withGainMap({
  photo,
  map,
  headroom,
  segments,
  describe = (packet) => packet,
}: GainMapped): Bytes {
  const second = withSegments(map, [
    xmpSegment(latin(mapNote(headroom))),
    segment(App2, Isolated, standardNote(headroom)),
  ]);
  const plain = latin(photoNote(second.length));
  const described = describe(plain);
  const notes = [
    ...segments,
    xmpSegment(fitsXmp(described) ? described : plain),
    segment(App2, Isolated, u16(0, 0)),
  ];
  const before = notes.reduce((sum, part) => sum + (part?.length ?? 0), 2);
  // It counts from after its own marker, length and name.
  const from = before + 4 + IndexHeader.length;
  // An index is as long whatever it says.
  const { length } = withSegments(photo, [...notes, index(0, 0, 0)]);
  const first = [...notes, index(length, length - from, second.length)];
  return concat(withSegments(photo, first), second);
}
