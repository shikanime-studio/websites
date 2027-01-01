/** A WebP with only a picture, which says its size and shows nothing. */
export const plainWebp = (
  picture: Uint8Array,
  { width, height } = { width: 1, height: 1 },
): Uint8Array<ArrayBuffer> => {
  const size = 10 + picture.length;
  const file = new Uint8Array(20 + size + (size % 2));
  const view = new DataView(file.buffer);
  const write = (text: string, at: number) =>
    file.set(new TextEncoder().encode(text), at);
  write("RIFF", 0);
  view.setUint32(4, file.length - 8, true);
  write("WEBPVP8 ", 8);
  view.setUint32(16, size, true);
  // How a picture starts that is not lossless, and its sides.
  file.set([0x9d, 0x01, 0x2a], 23);
  view.setUint16(26, width, true);
  view.setUint16(28, height, true);
  file.set(picture, 30);
  return file;
};
