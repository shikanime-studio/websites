import type { TgpuRoot } from "typegpu";
import type * as types from "typegpu/data";
import type { Descriptor } from "./glsl";
import type { GlGroup } from "./pipeline";
import type { TextureProps } from "./texture";
import { createGlBuffer } from "./buffer";
import { createGlPipeline } from "./pipeline";
import { createGlTexture } from "./texture";

type Filters = Readonly<
  Partial<Record<"magFilter" | "minFilter" | "mipmapFilter", string>>
>;

function createSampler(gl: WebGL2RenderingContext, filters: Filters) {
  const sampler = gl.createSampler();
  const { magFilter, minFilter, mipmapFilter } = filters;
  const isSmooth = minFilter === "linear";
  const between = mipmapFilter === "linear";
  const smaller = between
    ? isSmooth
      ? gl.LINEAR_MIPMAP_LINEAR
      : gl.NEAREST_MIPMAP_LINEAR
    : isSmooth
      ? gl.LINEAR_MIPMAP_NEAREST
      : gl.NEAREST_MIPMAP_NEAREST;
  const larger = magFilter === "linear" ? gl.LINEAR : gl.NEAREST;
  gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, smaller);
  gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, larger);
  gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return sampler;
}

/** What no browser can do with WebGL. Whoever draws has to do without. */
const isMissing = (what: string) => () => {
  throw new Error(`WebGL has no ${what}`);
};

/** What the stages of the engine ask of a root, done with WebGL. */
const createParts = (gl: WebGL2RenderingContext) => ({
  createBuffer: (schema: types.AnyWgslData, initial?: unknown) =>
    createGlBuffer(gl, schema, initial),
  createTexture: (props: TextureProps) => createGlTexture(gl, props),
  createSampler: (filters: Filters) => createSampler(gl, filters),
  createBindGroup: (
    layout: GlGroup["layout"],
    entries: GlGroup["entries"],
  ): GlGroup => ({ layout, entries }),
  createRenderPipeline: (descriptor: Descriptor) =>
    createGlPipeline(gl, descriptor),
  createComputePipeline: isMissing("compute shaders"),
  unwrap: isMissing("WebGPU"),
});

const contexts = new WeakMap<TgpuRoot, WebGL2RenderingContext>();

/** The context that a root draws with, if that is WebGL. */
export const glOf = (root: TgpuRoot) => contexts.get(root);

/**
 * A root of TypeGPU for a browser without WebGPU. That of `@typegpu/gl` has no
 * groups of bindings, no lists and no layers, which every stage here uses. Its
 * shaders are what this draws with.
 */
export function createGlRoot(gl: WebGL2RenderingContext): TgpuRoot {
  gl.bindVertexArray(gl.createVertexArray());
  // Only what the stages use is there, which the type of a root can't say.
  // eslint-disable-next-line ts/consistent-type-assertions
  const root = createParts(gl) as unknown as TgpuRoot;
  contexts.set(root, gl);
  return root;
}
