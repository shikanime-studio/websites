import type {
  Analysis,
  Endian,
  Field,
  Segment,
  ValueReference,
} from "./analysis";
import { Data } from "effect";
import { integerOf, validate } from "./analysis";

/**
 * A value change the UI asks for; it never carries bytes.
 *
 * A tagged enum rather than a hand-written union: the constructors and `$is`
 * guards come with the type, so a new variant cannot be added without every
 * match site seeing it.
 */
export type Mutation = Data.TaggedEnum<{
  number: { readonly id: string; readonly value: number };
  ascii: { readonly id: string; readonly value: string };
}>;

// The constructor and the type share a name on purpose — that merging is the
// documented Effect pattern, so `Mutation.number(...)` constructs `Mutation`.
// eslint-disable-next-line ts/no-redeclare
export const Mutation = Data.taggedEnum<Mutation>();

/** One range to overwrite. Same length as the bytes it replaces. */
export interface Write {
  readonly offset: number;
  readonly bytes: Uint8Array;
}

export interface Planned {
  /** Unchanged when the write fits the reserved bytes — referentially equal. */
  readonly analysis: Analysis;
  readonly writes: readonly Write[];
}

export interface Relocated {
  /** Offsets already shifted for the cut and the insert. */
  readonly analysis: Analysis;
  /** The old reservation, cut out of the original layout. */
  readonly removed: { readonly at: number; readonly length: number };
  /** The grown value, appended at its segment's end (original layout). */
  readonly inserted: { readonly at: number; readonly bytes: Uint8Array };
  /** Length fields and other in-place patches, addressed in the new layout. */
  readonly writes: readonly Write[];
}

export type Plan = Data.TaggedEnum<{
  ok: { readonly planned: Planned };
  relocated: { readonly relocated: Relocated };
  unknownField: { readonly id: string };
  outOfRange: { readonly id: string; readonly value: number };
  /** The mutation tag does not match the field's kind (number on ascii, ascii on numeric). */
  kindMismatch: {
    readonly id: string;
    readonly expected: Field["kind"];
    readonly got: "number" | "ascii";
  };
  /** The value is longer than the bytes reserved for it: relocate, never truncate. */
  needsRelocation: { readonly id: string; readonly required: number };
  /** The descriptor itself is unsound (validate() found problems): refuse before any write. */
  invalidAnalysis: { readonly problems: readonly string[] };
}>;

// eslint-disable-next-line ts/no-redeclare
export const Plan = Data.taggedEnum<Plan>();

function encodeNumber(
  kind: Field["kind"],
  endian: Endian,
  value: number,
): Uint8Array | null {
  const integer = integerOf(kind);
  if (!integer || !Number.isInteger(value)) return null;
  if (value < integer.min || value > integer.max) return null;
  const bytes = new Uint8Array(integer.width);
  integer.set(new DataView(bytes.buffer), value, endian === "le");
  return bytes;
}

function encodeAscii(value: string, reserved: number): Uint8Array | null {
  const encoded = new TextEncoder().encode(value);
  // One byte must stay for the terminator, like the EXIF ASCII convention.
  if (encoded.length + 1 > reserved) return null;
  const bytes = new Uint8Array(reserved);
  bytes.set(encoded);
  return bytes;
}

/**
 * Turn a mutation into the exact bytes to write, without touching them.
 *
 * Pure: same analysis and mutation always produce the same plan, which makes
 * the expensive part (parsing offsets) reusable and the cheap part (applying a
 * plan) trivially testable.
 */
export function plan(analysis: Analysis, mutation: Mutation): Plan {
  const problems = validate(analysis);
  if (problems.length > 0) return Plan.invalidAnalysis({ problems });

  const field = analysis.fields.get(mutation.id);
  if (!field) return Plan.unknownField({ id: mutation.id });

  const expected = field.kind === "ascii" ? "ascii" : "number";
  const got = Mutation.$is("number")(mutation) ? "number" : "ascii";
  if (expected !== got) {
    return Plan.kindMismatch({ id: field.id, expected: field.kind, got });
  }

  if (Mutation.$is("number")(mutation)) {
    const bytes = encodeNumber(field.kind, field.endian, mutation.value);
    if (!bytes) {
      return Plan.outOfRange({ id: field.id, value: mutation.value });
    }
    return Plan.ok({
      planned: { analysis, writes: [{ offset: field.offset, bytes }] },
    });
  }

  const bytes = encodeAscii(mutation.value, field.reserved);
  if (!bytes) {
    const required = new TextEncoder().encode(mutation.value).length + 1;
    return relocate(analysis, field, mutation.value, required);
  }
  return Plan.ok({
    planned: { analysis, writes: [{ offset: field.offset, bytes }] },
  });
}

/** Apply a plan to the caller's buffer. The analysis is never mutated. */
export function apply(view: DataView, planned: Planned): DataView {
  // Validate every write before touching the buffer: a plan either lands
  // whole or throws with the view untouched.
  for (const write of planned.writes) {
    if (write.offset + write.bytes.byteLength > view.byteLength) {
      throw new RangeError(
        `write at ${write.offset} exceeds ${view.byteLength} bytes`,
      );
    }
  }
  for (const write of planned.writes) {
    new Uint8Array(
      view.buffer,
      view.byteOffset + write.offset,
      write.bytes.byteLength,
    ).set(write.bytes);
  }
  return view;
}

function decodeAscii(bytes: Uint8Array): string {
  const end = bytes.indexOf(0);
  // Otherwise a leading U+FEFF would be taken for a byte order mark.
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(
    end === -1 ? bytes : bytes.subarray(0, end),
  );
}

/** Decode the bytes a field reserves, with no per-format branching. */
export function decodeField(bytes: Uint8Array, field: Field): number | string {
  const integer = integerOf(field.kind);
  if (!integer) return decodeAscii(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return integer.get(view, field.endian === "le");
}

/** Read one field through its descriptor. */
export function read(
  view: DataView,
  analysis: Analysis,
  id: string,
): number | string | null {
  const field = analysis.fields.get(id);
  if (!field) return null;
  return decodeField(
    new Uint8Array(view.buffer, view.byteOffset + field.offset, field.reserved),
    field,
  );
}

/** Shift every offset at or after `at`, and grow the segment containing it. */
function shift(analysis: Analysis, at: number, delta: number): Analysis {
  const move = (offset: number) => (offset >= at ? offset + delta : offset);
  const fields = new Map<string, Field>();
  for (const field of analysis.fields.values()) {
    fields.set(field.id, {
      ...field,
      offset: move(field.offset),
      ...(field.reference && {
        reference: {
          base: move(field.reference.base),
          pointerAt: move(field.reference.pointerAt),
          countAt: move(field.reference.countAt),
        },
      }),
    });
  }
  const segments = analysis.segments.map((segment) => {
    if (segment.start >= at) {
      return { ...segment, start: segment.start + delta };
    }
    const end = segment.start + segment.length;
    // An insertion at the segment's end grows it; one past it leaves it alone.
    return end >= at ? { ...segment, length: segment.length + delta } : segment;
  });
  return {
    ...analysis,
    byteLength: analysis.byteLength + delta,
    fields,
    segments,
  };
}

/** The new length of a segment, or null when it has no room for that. */
function lengthWrites(
  { lengthField: id }: Segment,
  fields: ReadonlyMap<string, Field>,
  length: number,
): readonly Write[] | null {
  const field = id ? fields.get(id) : undefined;
  if (!field) return [];
  const bytes = encodeNumber(field.kind, field.endian, length);
  return bytes && [{ offset: field.offset, bytes }];
}

/** Cuts the old reservation, and puts the value at the end of its segment. */
function moveToEnd(
  analysis: Analysis,
  field: Field,
  segment: Segment,
  value: string,
  required: number,
): Relocated | null {
  const bytes = encodeAscii(value, required);
  if (!bytes) return null;
  const { offset, reserved } = field;
  const at = segment.start + segment.length;
  // Everything after the cut moves left before the new value is appended at
  // what is now the segment's end.
  const removed = shift(analysis, offset + reserved, -reserved);
  const insertAt = at - reserved;
  const moved = shift(removed, insertAt, required);
  const fields = new Map(moved.fields);
  fields.set(field.id, { ...field, offset: insertAt, reserved: required });
  const length = segment.length - reserved + required;
  const writes = lengthWrites(segment, fields, length);
  return (
    writes && {
      analysis: { ...moved, fields },
      removed: { at: offset, length: reserved },
      inserted: { at, bytes },
      writes,
    }
  );
}

/**
 * Grow a value past its reservation: append it at the end of the segment that
 * owns it, shift what follows, and patch the segment's length field.
 *
 * A value with no owning segment, or a segment that cannot grow, is refused —
 * guessing a location would produce a file that parses and lies.
 */
function relocate(
  analysis: Analysis,
  field: Field,
  value: string,
  required: number,
): Plan {
  const segment = analysis.segments.find(
    (candidate) => candidate.id === field.segment,
  );
  const refuse = Plan.needsRelocation({ id: field.id, required });
  if (!segment || !segment.growable) return refuse;
  const { reference } = field;
  const relocated = reference
    ? append(analysis, field, reference, segment, value, required)
    : moveToEnd(analysis, field, segment, value, required);
  return relocated ? Plan.relocated({ relocated }) : refuse;
}

/** Room left after a value that moved, so the next few characters fit in place. */
const Slack = 64;

/**
 * Move a referenced value to the end of its segment and repoint its entry.
 *
 * The old bytes stay behind, unused. Cutting them would shift every other
 * value in the segment, including maker notes whose offsets are not mapped.
 */
function append(
  analysis: Analysis,
  field: Field,
  reference: ValueReference,
  segment: Segment,
  value: string,
  required: number,
): Relocated | null {
  if (segment.lengthField && !analysis.fields.has(segment.lengthField)) {
    return null;
  }

  const at = segment.start + segment.length;
  // TIFF values start on an even offset.
  const lead = (at - reference.base) % 2;
  const offset = at + lead;
  const reserved = Math.ceil(required / Slack) * Slack;
  const encoded = encodeAscii(value, reserved);
  const pointer = encodeNumber("u32", field.endian, offset - reference.base);
  const count = encodeNumber("u32", field.endian, reserved);
  if (!encoded || !pointer || !count) return null;

  const bytes = new Uint8Array(lead + reserved);
  bytes.set(encoded, lead);
  // A JPEG segment stops at 64 KiB: past that there is nowhere to grow.
  const longer = lengthWrites(
    segment,
    analysis.fields,
    segment.length + bytes.length,
  );
  if (!longer) return null;

  const moved = shift(analysis, at, bytes.length);
  const fields = new Map(moved.fields);
  fields.set(field.id, { ...field, offset, reserved });
  return {
    analysis: { ...moved, fields },
    removed: { at, length: 0 },
    inserted: { at, bytes },
    writes: [
      { offset: reference.countAt, bytes: count },
      { offset: reference.pointerAt, bytes: pointer },
      ...longer,
    ],
  };
}

/** Build the file the relocation describes; the input view is left untouched. */
export function applyRelocation(
  view: DataView,
  relocated: Relocated,
): Uint8Array {
  const source = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  const { removed, inserted } = relocated;
  const out = new Uint8Array(
    source.length - removed.length + inserted.bytes.length,
  );

  // prefix · (bytes between the cut and the append point) · new value · suffix
  out.set(source.subarray(0, removed.at), 0);
  const middle = source.subarray(removed.at + removed.length, inserted.at);
  out.set(middle, removed.at);
  const insertAt = inserted.at - removed.length;
  out.set(inserted.bytes, insertAt);
  out.set(source.subarray(inserted.at), insertAt + inserted.bytes.length);

  for (const write of relocated.writes) {
    out.set(write.bytes, write.offset);
  }
  return out;
}
