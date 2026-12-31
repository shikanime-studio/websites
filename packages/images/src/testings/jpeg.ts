import type { Bytes } from "../output/bytes";
import * as fc from "fast-check";
import { concat, u16 } from "../output/bytes";

/** What a browser writes: its own notes, then a picture. */
export const anyJpeg = fc
  .record({
    notes: fc.array(
      fc.record({
        marker: fc.integer({ min: 0xe0, max: 0xef }),
        body: fc.uint8Array({ maxLength: 40 }),
      }),
      { maxLength: 3 },
    ),
    picture: fc.uint8Array({ maxLength: 60 }),
  })
  .map(({ notes, picture }) => {
    const rest = concat(
      Uint8Array.of(0xff, 0xdb),
      picture,
      Uint8Array.of(0xff, 0xd9),
    );
    const segments = notes.map(({ marker, body }) =>
      concat(Uint8Array.of(0xff, marker), u16(body.length + 2), body),
    );
    const jpeg: Bytes = concat(Uint8Array.of(0xff, 0xd8), ...segments, rest);
    return { jpeg, picture: rest };
  });

export interface Note {
  readonly marker: number;
  /** Where its body starts in the file. */
  readonly at: number;
  readonly body: Uint8Array;
}

/** The notes of a JPEG that starts there, and where its picture does. */
export function readNotes(file: Uint8Array, start = 0) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const notes: Note[] = [];
  let at = start + 2;
  while (file[at + 1]! >= 0xe0 && file[at + 1]! <= 0xef) {
    const length = view.getUint16(at + 2);
    const body = file.subarray(at + 4, at + 2 + length);
    notes.push({ marker: file[at + 1]!, at: at + 4, body });
    at += 2 + length;
  }
  return { notes, pictureAt: at };
}
