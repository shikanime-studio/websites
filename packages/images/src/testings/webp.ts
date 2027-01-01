/** A WebP with only a picture, which nothing can show. */
export const plainWebp = (picture: Uint8Array): Uint8Array<ArrayBuffer> => {
  const length = picture.length + (picture.length % 2);
  const file = new Uint8Array(20 + length);
  const view = new DataView(file.buffer);
  const write = (text: string, at: number) =>
    file.set(new TextEncoder().encode(text), at);
  write("RIFF", 0);
  view.setUint32(4, file.length - 8, true);
  write("WEBPVP8 ", 8);
  view.setUint32(16, picture.length, true);
  file.set(picture, 20);
  return file;
};
