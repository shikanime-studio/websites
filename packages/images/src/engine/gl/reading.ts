import type { TgpuRoot } from "typegpu";
import type { GlTexture } from "./texture";
import { glOf } from "./root";

/** Taking pixels back from WebGL. */

/** What was made by a root for WebGL, whatever TypeGPU calls it. */
function isGlTexture(texture: object): texture is GlTexture {
  return "framebufferOf" in texture;
}

/** The rows of a texture with four channels, from the first one. */
interface Rows {
  readonly texture: object;
  readonly width: number;
  readonly height: number;
}

function aimAt(root: TgpuRoot, texture: object): WebGL2RenderingContext {
  const gl = glOf(root);
  if (!gl || !isGlTexture(texture)) throw new Error("This is not in WebGL");
  gl.bindFramebuffer(gl.FRAMEBUFFER, texture.framebufferOf(0));
  return gl;
}

/** A GPU that is gone answers with nothing but zeros. */
function checked<A>(gl: WebGL2RenderingContext, pixels: A): A {
  if (gl.isContextLost()) throw new Error("The GPU was lost");
  return pixels;
}

/** What a texture holds, as fractions. */
export function readFloats(root: TgpuRoot, { texture, width, height }: Rows) {
  const gl = aimAt(root, texture);
  const pixels = new Float32Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pixels);
  return checked(gl, pixels);
}

/** Shows a texture as a bitmap, with its first row on top. */
export function takeBitmap(
  root: TgpuRoot,
  { texture, width, height }: Rows,
): ImageBitmap {
  const gl = aimAt(root, texture);
  const { canvas } = gl;
  if (!("transferToImageBitmap" in canvas)) {
    throw new Error("This canvas is on the page");
  }
  canvas.width = width;
  canvas.height = height;
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  // The first row of a canvas is its lowest one in WebGL.
  gl.blitFramebuffer(
    ...([0, 0, width, height] as const),
    ...([0, height, width, 0] as const),
    ...([gl.COLOR_BUFFER_BIT, gl.NEAREST] as const),
  );
  return canvas.transferToImageBitmap();
}
