/** Putting files together. All numbers have their highest byte first. */

export type Bytes = Uint8Array<ArrayBuffer>;

export const concat = (...parts: readonly Uint8Array[]): Bytes => {
  const all = new Uint8Array(
    parts.reduce((sum, { length }) => sum + length, 0),
  );
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};

const written =
  (size: number, write: (view: DataView, at: number, value: number) => void) =>
  (...values: readonly number[]): Bytes => {
    const bytes = new Uint8Array(values.length * size);
    const view = new DataView(bytes.buffer);
    values.forEach((value, i) => write(view, i * size, value));
    return bytes;
  };

export const u16 = written(2, (view, at, value) => view.setUint16(at, value));
export const u32 = written(4, (view, at, value) => view.setUint32(at, value));

/** Every character is one byte. */
export const latin = (text: string): Bytes =>
  Uint8Array.from(text, (char) => char.charCodeAt(0));

/** The bytes of a stream, as they come out. */
export const readAll = async (stream: ReadableStream<Bytes>): Promise<Bytes> =>
  new Uint8Array(await new Response(stream).arrayBuffer());

/** As zlib has it, which is what PNG, TIFF and profiles in a PNG take. */
export const deflate = (bytes: Bytes): Promise<Bytes> =>
  readAll(
    new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate")),
  );
