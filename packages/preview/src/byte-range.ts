/** Part of a file, as the first byte and how many follow. */
export interface BytePart {
  readonly offset: number;
  readonly length: number;
}

const OneRange = /^bytes=(\d*)-(\d*)$/;

/**
 * What a `Range` header asks of a file: one part of it, `"none"` when the
 * file has nothing there, or `null` for all of it. A header that makes no
 * sense, or asks for several parts, may be answered with the whole file.
 */
export function partOf(
  header: string | null,
  size: number,
): BytePart | "none" | null {
  const [, first, last] = OneRange.exec(header ?? "") ?? [];
  if (first === undefined || last === undefined || !(first || last)) {
    return null;
  }
  if (!first) {
    const length = Math.min(Number(last), size);
    return length > 0 ? { offset: size - length, length } : "none";
  }
  const offset = Number(first);
  const end = last ? Number(last) + 1 : size;
  if (last && end <= offset) return null;
  return offset < size
    ? { offset, length: Math.min(end, size) - offset }
    : "none";
}
