import type { Bytes } from "./bytes";
import { concat, latin, u16 } from "./bytes";

/** What goes in a JPEG besides its picture. The picture is never touched. */

const StartOfImage = Uint8Array.of(0xff, 0xd8);
const LongestBody = 0xffff - 2;

export const segment = (marker: number, ...parts: readonly Uint8Array[]) => {
  const body = concat(...parts);
  if (body.length > LongestBody) {
    throw new RangeError("This does not fit in a segment of a JPEG");
  }
  return concat(Uint8Array.of(0xff, marker), u16(body.length + 2), body);
};

const App0 = 0xe0;
const App1 = 0xe1;
export const App2 = 0xe2;
const App15 = 0xef;

/** What the browser says of the file: Fade says that by itself. */
export function withoutNotes(jpeg: Bytes): Bytes {
  const view = new DataView(jpeg.buffer, jpeg.byteOffset, jpeg.byteLength);
  let at = StartOfImage.length;
  while (at + 4 <= jpeg.length) {
    const marker = view.getUint8(at + 1);
    if (marker < App0 || marker > App15) break;
    at += 2 + view.getUint16(at + 2);
  }
  return jpeg.subarray(at);
}

/** In a JPEG that would be too long, it is left out. */
export const exifSegment = (exif: Uint8Array | null): Bytes | null =>
  exif && exif.length + 6 <= LongestBody
    ? segment(App1, latin("Exif\0\0"), exif)
    : null;

const XmpHeader = latin("http://ns.adobe.com/xap/1.0/\0");

export const xmpSegment = (packet: Uint8Array): Bytes =>
  segment(App1, XmpHeader, packet);

/** Whether a JPEG has room for it. */
export const fitsXmp = ({ length }: Uint8Array): boolean =>
  XmpHeader.length + length <= LongestBody;

export const profileSegment = (profile: Bytes): Bytes =>
  segment(App2, latin("ICC_PROFILE\0"), Uint8Array.of(1, 1), profile);

/** A JPEG of the browser, with these segments and none of its own. */
export const withSegments = (
  jpeg: Bytes,
  segments: ReadonlyArray<Bytes | null>,
): Bytes =>
  concat(
    StartOfImage,
    ...segments.filter((part) => part !== null),
    withoutNotes(jpeg),
  );
