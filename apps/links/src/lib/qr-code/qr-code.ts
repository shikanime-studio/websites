import type { Fixed, IsDark } from "./squares";
import { Option } from "effect";
import { bitsOf, bytesOf } from "./bytes";
import { masks, troubleOf } from "./masks";
import { fixedOf, formatOf, sizeOf } from "./squares";
import { versionFor } from "./versions";

/**
 * A QR code, as ISO/IEC 18004 has it: what a phone's camera reads an address
 * from. It takes the smallest size that has room for the text.
 */
export interface QrCode {
  /** How many squares it is wide, and high. */
  readonly size: number;
  readonly isDark: IsDark;
}

/** The light squares that a camera needs on every side. */
export const Margin = 4;

/** Where the bits of the text go: up and down, in columns of two. */
function* placesFor(size: number, isFree: (x: number, y: number) => boolean) {
  // The dotted line takes a column of its own.
  const pairs = Array.from({ length: (size - 1) / 2 }, (_, at) => {
    const right = size - 1 - at * 2;
    return right <= 6 ? right - 1 : right;
  });
  for (const [turn, right] of pairs.entries()) {
    for (let step = 0; step < size; step++) {
      const y = turn % 2 === 0 ? size - 1 - step : step;
      for (const x of [right, right - 1]) if (isFree(x, y)) yield `${x},${y}`;
    }
  }
}

/** The code with one of the masks over its text. */
const masked = (
  { size, fixed, text }: Drawn,
  [mask, turns]: readonly [number, IsDark],
): IsDark => {
  const format = formatOf(size, mask);
  return (x, y) =>
    fixed(x, y) === undefined || format.has(`${x},${y}`)
      ? (format.get(`${x},${y}`) ?? text.has(`${x},${y}`) !== turns(x, y))
      : fixed(x, y) === true;
};

interface Drawn {
  readonly size: number;
  readonly fixed: Fixed;
  /** The squares where the text is dark. */
  readonly text: ReadonlySet<string>;
}

/** The code for a text, or none when it is too long for one that reads well. */
export function qrCodeOf(said: string): Option.Option<QrCode> {
  const bytes = new TextEncoder().encode(said);
  const version = versionFor(bytes.length);
  if (version === undefined) return Option.none();
  const size = sizeOf(version);
  const fixed = fixedOf(version);
  const format = formatOf(size, 0);
  const bits = bytesOf(bytes, version).flatMap((byte) => bitsOf(byte, 8));
  const places = placesFor(
    size,
    (x, y) => fixed(x, y) === undefined && !format.has(`${x},${y}`),
  );
  const text = new Set([...places].filter((_, at) => bits[at] === 1));
  const [first, ...others] = Array.from(masks.entries(), (mask) => {
    const isDark = masked({ size, fixed, text }, mask);
    return { size, isDark, trouble: troubleOf(size, isDark) };
  });
  return Option.map(Option.fromUndefinedOr(first), (start) =>
    others.reduce(
      (best, each) => (each.trouble < best.trouble ? each : best),
      start,
    ),
  );
}

/** The dark squares as one path, for a picture as wide as `size`. */
export const pathOf = ({ size, isDark }: QrCode): string => {
  const line = Array.from({ length: size }, (_, at) => at);
  return line
    .flatMap((y) =>
      line.filter((x) => isDark(x, y)).map((x) => `M${x} ${y}h1v1h-1z`),
    )
    .join("");
};
