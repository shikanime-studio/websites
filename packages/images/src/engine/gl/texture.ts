import type { Size } from "../passes/framing";

/** Textures for WebGL, with their rows where WebGPU has them. */

interface Format {
  /** How it is kept, and how its pixels are given. */
  readonly kept: number;
  readonly pixels: number;
  readonly numbers: number;
}

const formatsOf = (
  gl: WebGL2RenderingContext,
): Readonly<Record<string, Format>> => ({
  r8unorm: { kept: gl.R8, pixels: gl.RED, numbers: gl.UNSIGNED_BYTE },
  rgba8unorm: { kept: gl.RGBA8, pixels: gl.RGBA, numbers: gl.UNSIGNED_BYTE },
  rgba16float: { kept: gl.RGBA16F, pixels: gl.RGBA, numbers: gl.HALF_FLOAT },
  rgba32float: { kept: gl.RGBA32F, pixels: gl.RGBA, numbers: gl.FLOAT },
  r32float: { kept: gl.R32F, pixels: gl.RED, numbers: gl.FLOAT },
  r16uint: {
    ...{ kept: gl.R16UI, pixels: gl.RED_INTEGER, numbers: gl.UNSIGNED_SHORT },
  },
});

export interface TextureProps {
  /** Width, height and, for one with layers, how many. */
  readonly size: readonly number[];
  readonly format: string;
  readonly mipLevelCount?: number | undefined;
}

/** All of a texture, or a layer to draw on. */
export interface GlView {
  readonly texture: GlTexture;
  readonly layer: number;
}

export interface GlTexture {
  readonly props: TextureProps;
  readonly $usage: () => GlTexture;
  readonly createView: (
    schema?: unknown,
    options?: { readonly baseArrayLayer?: number },
  ) => GlView;
  readonly write: (
    pixels: ImageBitmap | OffscreenCanvas | ArrayBufferView,
  ) => void;
  readonly generateMipmaps: () => void;
  readonly destroy: () => void;
  /** What it is bound as. */
  readonly target: number;
  readonly raw: WebGLTexture;
  /** To draw on a layer of it, or to read from one. */
  readonly framebufferOf: (layer: number) => WebGLFramebuffer;
}

/** A picture in another size. */
function resized(
  image: ImageBitmap | OffscreenCanvas,
  { width, height }: Size,
) {
  if (image.width === width && image.height === height) return image;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw a smaller picture");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

function createRaw(
  gl: WebGL2RenderingContext,
  target: number,
  { size, mipLevelCount = 1 }: TextureProps,
  { kept }: Format,
) {
  const [width = 1, height = 1, layers] = size;
  const raw = gl.createTexture();
  gl.bindTexture(target, raw);
  if (layers === undefined) {
    gl.texStorage2D(target, mipLevelCount, kept, width, height);
  } else {
    gl.texStorage3D(target, mipLevelCount, kept, width, height, layers);
  }
  // For one that is read pixel by pixel. What is read between them has a sampler.
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return raw;
}

function createFramebuffer(
  gl: WebGL2RenderingContext,
  { target, raw, props }: Pick<GlTexture, "target" | "raw" | "props">,
  layer: number,
) {
  const framebuffer = gl.createFramebuffer();
  const [at, color] = [gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0];
  gl.bindFramebuffer(at, framebuffer);
  if (target === gl.TEXTURE_2D) {
    gl.framebufferTexture2D(at, color, target, raw, 0);
  } else {
    gl.framebufferTextureLayer(at, color, raw, 0, layer);
  }
  if (gl.checkFramebufferStatus(at) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`This browser cannot draw in ${props.format}`);
  }
  return framebuffer;
}

export function createGlTexture(
  gl: WebGL2RenderingContext,
  props: TextureProps,
): GlTexture {
  const format = formatsOf(gl)[props.format];
  if (!format) throw new Error(`WebGL has no textures in ${props.format}`);
  const [width = 1, height = 1, layers] = props.size;
  const target = layers === undefined ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY;
  const raw = createRaw(gl, target, props, format);
  const framebuffers = new Map<number, WebGLFramebuffer>();
  const { pixels: order, numbers } = format;

  const texture: GlTexture = {
    ...{ props, target, raw },
    $usage: () => texture,
    createView: (_, { baseArrayLayer: layer = 0 } = {}) => ({ texture, layer }),
    write(pixels) {
      gl.bindTexture(target, raw);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      // What is drawn on a canvas lies over a photo, for which it is multiplied
      // by its opacity already.
      const isLaid = pixels instanceof OffscreenCanvas;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, isLaid);
      const at = [gl.TEXTURE_2D, 0, 0, 0, width, height] as const;
      if (ArrayBuffer.isView(pixels)) {
        gl.texSubImage2D(...at, order, numbers, pixels);
      } else {
        const image = resized(pixels, { width, height });
        gl.texSubImage2D(...at, order, numbers, image);
      }
    },
    generateMipmaps() {
      gl.bindTexture(target, raw);
      gl.generateMipmap(target);
    },
    destroy() {
      framebuffers.forEach((framebuffer) => gl.deleteFramebuffer(framebuffer));
      framebuffers.clear();
      gl.deleteTexture(raw);
    },
    framebufferOf(layer) {
      const known = framebuffers.get(layer);
      if (known) return known;
      const created = createFramebuffer(gl, { target, raw, props }, layer);
      framebuffers.set(layer, created);
      return created;
    },
  };
  return texture;
}
