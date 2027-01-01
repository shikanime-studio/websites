import type { UnreadablePhoto } from "../../errors";
import type { Change } from "./write-notes";
import type { PacketLimits } from "./xmp";
import { Effect, Result } from "effect";
import { NotesDamaged } from "../../errors";
import { usualPacket } from "../../usual";
import { readBytes } from "../source";
import { readDirectory } from "../tiff-directory";
import { changed } from "./write-notes";
import { encodeXmp, fitXmp } from "./write-xmp";
import { decodeXmp } from "./xmp";

/**
 * The packet of XMP in a TIFF, which anyone may have made or changed. It opens
 * only the first directory and the packet, however large the file is, and
 * follows no chain, so that none can go around in circles.
 */

const [Big, Little] = [0x4d4d, 0x4949] as const;
const [Version, HeaderLength, EntryLength] = [42, 8, 12] as const;
/** In an entry, behind its tag and its type. */
const CountAt = 4;
const XmpTag = 700;
/** Bytes, as the XMP standard says, or bytes of no kind. */
const PacketTypes: ReadonlySet<number> = new Set([1, 7]);
/** Four or fewer stand in the entry itself. */
const LeastOutside = 5;
/** For what changes next, without moving anything. */
const Room = 2048;

const damaged = (reason: string) => new NotesDamaged({ reason });

/** These bytes, all of which must be in the file. */
const bytesAt = Effect.fnUntraced(function* (
  file: Blob,
  start: number,
  length: number,
) {
  if (start + length > file.size) {
    return yield* damaged("It points past its end");
  }
  return new DataView(yield* readBytes(file.slice(start, start + length)));
});

interface Header {
  readonly isLittle: boolean;
  /** Where the first directory is. */
  readonly start: number;
}

const headerOf = Effect.fnUntraced(function* (
  file: Blob,
): Effect.fn.Return<Header, UnreadablePhoto | NotesDamaged> {
  const view = yield* bytesAt(file, 0, HeaderLength);
  const order = view.getUint16(0);
  const isLittle = order === Little;
  const isTiff =
    (isLittle || order === Big) && view.getUint16(2, isLittle) === Version;
  if (!isTiff) return yield* damaged("It is no TIFF");
  const start = view.getUint32(CountAt, isLittle);
  if (start < HeaderLength) return yield* damaged("It starts in its header");
  return { isLittle, start };
});

interface Packet extends Header {
  /** Where in the file its entry is. */
  readonly entryAt: number;
  readonly at: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

/** Nothing in a TIFF that has none. */
const packetOf = Effect.fnUntraced(function* (
  file: Blob,
  { longest = usualPacket }: PacketLimits = {},
): Effect.fn.Return<Packet | null, UnreadablePhoto | NotesDamaged> {
  const header = yield* headerOf(file);
  const { isLittle, start } = header;
  const count = (yield* bytesAt(file, start, 2)).getUint16(0, isLittle);
  const directory = yield* bytesAt(file, start, 2 + count * EntryLength);
  // Only where the packet is counts here, and no list of numbers.
  const options = { isLittle, longest: 0 };
  const entry = readDirectory(directory, 0, options).entries.get(XmpTag);
  if (!entry) return null;
  if (!PacketTypes.has(entry.type)) return yield* damaged("It is no packet");
  if (entry.count > longest) return yield* damaged("The packet is too long");
  if (entry.count < LeastOutside) return yield* damaged("It is too short");
  const at = entry.valueAt;
  const { buffer } = yield* bytesAt(file, at, entry.count);
  const bytes = new Uint8Array(buffer);
  return { ...header, entryAt: start + entry.at, at, bytes };
});

/** The packet in a TIFF, or nothing when it has none. */
export const xmpOfTiff = (
  file: Blob,
  limits?: PacketLimits,
): Effect.Effect<
  Uint8Array<ArrayBuffer> | null,
  UnreadablePhoto | NotesDamaged
> => Effect.map(packetOf(file, limits), (packet) => packet?.bytes ?? null);

/** A packet with room behind it, as the standard advises. */
export const withRoom = (packet: Uint8Array<ArrayBuffer>) =>
  Result.gen(function* () {
    const xml = yield* decodeXmp(packet);
    const roomy = yield* fitXmp(xml, packet.length + Room);
    return roomy === null ? packet : encodeXmp(roomy);
  });

/** The same packet in the place of the old one, where there is room for it. */
const inPlace = ({ at, bytes }: Packet, packet: Uint8Array<ArrayBuffer>) =>
  Result.gen(function* () {
    const fitting = yield* fitXmp(yield* decodeXmp(packet), bytes.length);
    if (fitting === null) return null;
    const change: Change = {
      ...{ offset: at, length: bytes.length },
      bytes: encodeXmp(fitting),
    };
    return change;
  });

/**
 * The packet at the end of the file, and the entry that leads to it. In a TIFF
 * of Fade there are only some small tags between the two.
 */
const atTheEnd = Effect.fnUntraced(function* (
  file: Blob,
  { entryAt, at, bytes, isLittle }: Packet,
  packet: Uint8Array<ArrayBuffer>,
) {
  const roomy = yield* Effect.fromResult(withRoom(packet));
  const isLast = at + bytes.length === file.size && at > entryAt;
  // Everything in a TIFF starts at an even place.
  const to = isLast ? at : file.size + (file.size % 2);
  const kept = yield* readBytes(file.slice(entryAt, isLast ? at : file.size));
  const after = new Uint8Array(to - entryAt + roomy.length);
  after.set(new Uint8Array(kept));
  after.set(roomy, to - entryAt);
  const view = new DataView(after.buffer);
  view.setUint32(CountAt, roomy.length, isLittle);
  view.setUint32(CountAt * 2, to, isLittle);
  return { offset: entryAt, length: file.size - entryAt, bytes: after };
});

/**
 * What to change in a TIFF so that its packet changes in this way. No byte of
 * the picture is part of that. Nothing when all is right already.
 */
export const changeTiffNotes = Effect.fnUntraced(function* <E>(
  file: Blob,
  plan: (packet: Uint8Array) => Result.Result<Change | null, E>,
) {
  const packet = yield* packetOf(file);
  if (!packet) return yield* damaged("It has no notes");
  const how = yield* Effect.fromResult(plan(packet.bytes));
  if (how === null) return null;
  const after = changed(packet.bytes, how);
  const small = yield* Effect.fromResult(inPlace(packet, after));
  return small ?? (yield* atTheEnd(file, packet, after));
});
