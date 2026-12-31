import { readAll } from "../output/bytes";

const Sizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };

/** Reads a TIFF as the standard says, to look at what was written. */
export async function readTiff(file: Blob) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const start = view.getUint32(4);
  const tags = new Map<number, { type: number; from: number; count: number }>();
  for (let i = 0; i < view.getUint16(start); i++) {
    const at = start + 2 + i * 12;
    const [type, count] = [view.getUint16(at + 2), view.getUint32(at + 4)];
    const isInside = (Sizes[type] ?? 8) * count <= 4;
    const from = isInside ? at + 8 : view.getUint32(at + 8);
    tags.set(view.getUint16(at), { type, from, count });
  }
  const numbers = (id: number) => {
    const { type, from, count } = tags.get(id)!;
    return Array.from({ length: count }, (_, i) =>
      type === 3 ? view.getUint16(from + i * 2) : view.getUint32(from + i * 4),
    );
  };
  const bytesOf = (id: number) => {
    const { from, count } = tags.get(id)!;
    return bytes.slice(from, from + count);
  };

  const [width, height] = [numbers(256)[0]!, numbers(257)[0]!];
  const depth = numbers(258)[0]!;
  const channels = numbers(277)[0]!;
  const rowBytes = (width * channels * depth) / 8;
  const [places, sizes] = [numbers(273), numbers(279)];
  const strips = await Promise.all(
    places.map((from, i) =>
      readAll(
        new Blob([bytes.slice(from, from + sizes[i]!)])
          .stream()
          .pipeThrough(new DecompressionStream("deflate")),
      ),
    ),
  );
  const rows = strips.flatMap((strip) =>
    Array.from({ length: strip.length / rowBytes }, (_, row) =>
      strip.slice(row * rowBytes, (row + 1) * rowBytes),
    ),
  );
  const whole = rows.flatMap((row) => {
    if (depth === 32) {
      for (let i = channels; i < row.length; i++) row[i]! += row[i - channels]!;
      const count = row.length / 4;
      return Array.from(row, (_, i) => row[(i % 4) * count + (i >> 2)]!);
    }
    const values = new DataView(row.buffer);
    const size = depth / 8;
    for (let i = channels * size; i < row.length; i += size) {
      const left = i - channels * size;
      if (size === 1) row[i]! += row[left]!;
      else {
        values.setUint16(i, values.getUint16(i) + values.getUint16(left));
      }
    }
    return [...row];
  });
  return {
    ...{ width, height, depth, channels, numbers, bytesOf },
    has: (id: number) => tags.has(id),
    bytes: Uint8Array.from(whole),
  };
}
