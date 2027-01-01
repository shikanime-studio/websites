import * as fc from "fast-check";
import { d, readFromArrayBuffer } from "typegpu";
import { expect, it, vi } from "vitest";
import { createGlBuffer } from "./buffer";

/** Takes what is sent to it, and says how many texels that was. */
function createSink() {
  const sent = vi.fn<(texels: number) => void>();
  const gl = {
    ...{ createTexture: () => ({}), bindTexture: vi.fn() },
    ...{
      texStorage2D: vi.fn(),
      texParameteri: vi.fn(),
      deleteTexture: vi.fn(),
    },
    texSubImage2D: (...[, , , , width, height]: number[]) =>
      sent(width! * height!),
  };
  return { sent, gl: gl as unknown as WebGL2RenderingContext };
}

const anyNumbers = fc.array(fc.nat(), { minLength: 1, maxLength: 9000 });

it("holds a list as it was written, and sends it once", async () => {
  await fc.assert(
    fc.property(anyNumbers, (numbers) => {
      const { gl, sent } = createSink();
      const schema = d.arrayOf(d.u32, numbers.length);
      const buffer = createGlBuffer(gl, schema, numbers);
      const held = buffer.words();
      expect(readFromArrayBuffer(held.buffer, schema)).toEqual(numbers);

      const texels = () => sent.mock.calls.reduce((all, [one]) => all + one, 0);
      buffer.texture();
      buffer.texture();
      expect(texels() * 4).toBe(held.length);
      buffer.write(numbers);
      buffer.texture();
      expect(texels() * 4).toBe(held.length * 2);
    }),
    { numRuns: 50 },
  );
});
