import { Effect, Schema, Stream } from "effect";

/** There are more files than a zip can list, or they are too large for it. */
export class TooLarge extends Schema.TaggedError<TooLarge>()("TooLarge", {
  asked: Schema.Number,
  largest: Schema.Number,
}) {}

type Bytes = Uint8Array<ArrayBuffer>;

/** One file of a zip. */
export interface Entry<E = never, R = never> {
  readonly name: string;
  readonly contents: Stream.Stream<Uint8Array, E, R>;
}

/** What the end of a zip says of each file in it. */
interface Listed {
  readonly name: Bytes;
  readonly sum: number;
  readonly size: number;
  readonly offset: number;
}

const FirstVersion = 20;
/** Names are in UTF-8, and the sizes of a file come after it. */
const Flags = 0x0808;
/** 1980-01-01, where the calendar of zips begins. */
const FirstDay = 0x21;
/** A size has four bytes, and a count two. */
const LargestSize = 0xffffffff;
const LargestCount = 0xffff;

const sums = Uint32Array.from({ length: 256 }, (_, byte) => {
  let sum = byte;
  for (let bit = 0; bit < 8; bit += 1)
    sum = sum & 1 ? (sum >>> 1) ^ 0xedb88320 : sum >>> 1;
  return sum;
});

/** The CRC-32 of what came before and of these bytes. */
export function sumOf(bytes: Uint8Array, before = 0): number {
  let sum = ~before;
  // Counting is twice as fast here as going over the bytes themselves.
  for (let at = 0; at < bytes.length; at += 1)
    sum = (sum >>> 8) ^ (sums[(sum ^ (bytes[at] ?? 0)) & 0xff] ?? 0);
  return ~sum >>> 0;
}

type Field = readonly [width: 2 | 4, value: number];

/** Numbers one after the other, with their smallest byte first. */
function fieldsOf(...fields: readonly Field[]): Bytes {
  const bytes = new Uint8Array(fields.reduce((sum, [width]) => sum + width, 0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  for (const [width, value] of fields) {
    if (width === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += width;
  }
  return bytes;
}

/** Files are kept as they are: photos and videos are packed already. */
const about: readonly Field[] = [
  [2, FirstVersion],
  [2, Flags],
  [2, 0],
  [2, 0],
  [2, FirstDay],
];

const beginOf = (name: Bytes) => [
  fieldsOf(
    [4, 0x04034b50],
    ...about,
    ...[0, 0, 0].map((later): Field => [4, later]),
    [2, name.length],
    [2, 0],
  ),
  name,
];

const endOf = ({ sum, size }: Listed) =>
  fieldsOf([4, 0x08074b50], [4, sum], [4, size], [4, size]);

const lineOf = ({ name, sum, size, offset }: Listed) => [
  fieldsOf(
    [4, 0x02014b50],
    [2, FirstVersion],
    ...about,
    [4, sum],
    [4, size],
    [4, size],
    [2, name.length],
    ...[0, 0, 0, 0].map((none): Field => [2, none]),
    [4, 0],
    [4, offset],
  ),
  name,
];

const closeOf = (count: number, size: number, offset: number) =>
  fieldsOf(
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, count],
    [2, count],
    [4, size],
    [4, offset],
    [2, 0],
  );

/** How much of the zip a file takes: what is before it, itself and its end. */
const roomOf = ({ name, size }: Listed) => 30 + name.length + size + 16;

const atMost = (largest: number, asked: number) =>
  asked > largest ? Effect.fail(new TooLarge({ asked, largest })) : Effect.void;

/** The files so far. */
interface Zipped {
  readonly listed: Listed[];
  offset: number;
}

/** A file on its way into the zip, which is listed once all of it went by. */
function written<E, R>({ name, contents }: Entry<E, R>, zip: Zipped) {
  const file = { name: new TextEncoder().encode(name), offset: zip.offset };
  let sum = 0;
  let size = 0;
  const passing = contents.pipe(
    Stream.tap((chunk) => {
      sum = sumOf(chunk, sum);
      size += chunk.length;
      return atMost(LargestSize, file.offset + size);
    }),
  );
  const end = Stream.suspend(() => {
    const listed = { ...file, sum, size };
    zip.listed.push(listed);
    zip.offset += roomOf(listed);
    return Stream.make(endOf(listed));
  });
  return Stream.fromArray(beginOf(file.name)).pipe(
    Stream.concat(passing),
    Stream.concat(end),
  );
}

/** The list of all files, which is what a reader looks at first. */
function closing({ listed, offset }: Zipped) {
  const lines = listed.flatMap(lineOf);
  const size = lines.reduce((sum, { length }) => sum + length, 0);
  return Stream.unwrap(
    Effect.as(
      atMost(LargestCount, listed.length),
      Stream.fromArray([...lines, closeOf(listed.length, size, offset)]),
    ),
  );
}

/**
 * The files as one zip, made while it is read, so that none of them has to fit
 * in memory. It holds up to 4 GiB.
 */
export const write = <E, R, E2, R2>(
  entries: Stream.Stream<Entry<E, R>, E2, R2>,
): Stream.Stream<Uint8Array, E | E2 | TooLarge, R | R2> =>
  Stream.suspend(() => {
    const zip: Zipped = { listed: [], offset: 0 };
    return entries.pipe(
      Stream.flatMap((entry) => written(entry, zip)),
      Stream.concat(Stream.suspend(() => closing(zip))),
    );
  });
