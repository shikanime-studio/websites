import type * as types from "typegpu/data";
import { d, writeToArrayBuffer } from "typegpu";
import { TexelBytes, TexelsAcross } from "./words";

/** Buffers for WebGL. They stay in memory, and go to the GPU as they are read. */

export interface GlBuffer {
  readonly $usage: () => GlBuffer;
  /** A value, or the bytes of one. */
  readonly write: (value: unknown) => void;
  readonly destroy: () => void;
  /** Its bytes, as whole numbers, for the uniforms of a shader. */
  readonly words: () => Uint32Array<ArrayBuffer>;
  /** A texture with the same bytes, for a list. */
  readonly texture: () => WebGLTexture;
}

/** Whole rows of texels, which a texture is filled by. */
const roundUp = (bytes: number, step: number) => Math.ceil(bytes / step) * step;

function createWordTexture(gl: WebGL2RenderingContext, rows: number) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, TexelsAcross, rows);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

/**
 * Puts all that is held in a texture. All but the last row is full, which is as
 * long as it has to be.
 */
function send(
  gl: WebGL2RenderingContext,
  held: ArrayBuffer,
  texture: WebGLTexture,
) {
  const words = new Uint32Array(held);
  const texels = held.byteLength / TexelBytes;
  const rows = Math.floor(texels / TexelsAcross);
  const put = (top: number, width: number, height: number) => {
    if (width * height === 0) return;
    const from = (top * TexelsAcross * TexelBytes) / 4;
    gl.texSubImage2D(
      ...([gl.TEXTURE_2D, 0, 0, top, width, height] as const),
      ...([gl.RGBA_INTEGER, gl.UNSIGNED_INT, words, from] as const),
    );
  };
  gl.bindTexture(gl.TEXTURE_2D, texture);
  put(0, TexelsAcross, rows);
  put(rows, texels % TexelsAcross, 1);
}

export function createGlBuffer(
  gl: WebGL2RenderingContext,
  schema: types.AnyWgslData,
  initial?: unknown,
): GlBuffer {
  const size = Math.max(TexelBytes, d.sizeOf(schema));
  const held = new ArrayBuffer(roundUp(size, TexelBytes));
  let texture: WebGLTexture | null = null;
  let isSent = false;

  const buffer: GlBuffer = {
    $usage: () => buffer,
    write(value) {
      isSent = false;
      if (value instanceof ArrayBuffer) {
        new Uint8Array(held).set(new Uint8Array(value).subarray(0, size));
        return;
      }
      // The schema says what the value is, which the types of a list can't.
      // eslint-disable-next-line ts/consistent-type-assertions
      writeToArrayBuffer(held, schema, value as never);
    },
    destroy() {
      gl.deleteTexture(texture);
      texture = null;
    },
    words: () => new Uint32Array(held),
    texture() {
      const rows = Math.ceil(held.byteLength / TexelBytes / TexelsAcross);
      if (!texture) isSent = false;
      texture ??= createWordTexture(gl, rows);
      if (!isSent) send(gl, held, texture);
      isSent = true;
      return texture;
    },
  };
  if (initial !== undefined) buffer.write(initial);
  return buffer;
}
