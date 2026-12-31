import * as fc from "fast-check";

/** A small picture, where every number can be anything. */
export const anyPicture = fc
  .record({
    width: fc.integer({ min: 1, max: 12 }),
    height: fc.integer({ min: 1, max: 12 }),
    channels: fc.constantFrom(3 as const, 4 as const),
  })
  .chain((size) => {
    const length = size.width * size.height * size.channels;
    return fc
      .uint16Array({ minLength: length, maxLength: length })
      .map((pixels) => ({ ...size, pixels: new Uint16Array(pixels) }));
  });
