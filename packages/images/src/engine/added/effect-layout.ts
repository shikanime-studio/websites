import tgpu, { d } from "typegpu";

/**
 * What the shader of an added effect is given, and in which places. It is apart
 * from the rest since it is on both sides of the wall: what turns the effect
 * into a shader goes by it, and so does what draws with that shader.
 */

/** A change of what is here makes every shader from before it useless. */
export const EffectFormat = 1;

/** As every texture that the engine works on. */
const TargetFormat = "rgba16float";

export const DrawingSchema = d.struct({
  /** Of the whole frame, in pixels of the drawing. */
  size: d.vec2f,
  /** Where in the frame the drawing starts. */
  origin: d.vec2f,
  /** A thousandth of the longest side of the photo, in pixels. */
  unit: d.f32,
});

/** What a shader calls a slider, whose own name may be a word of WGSL. */
export const paramInShader = (name: string) => `slider_${name}`;

/** One number for each slider, in their order. */
export const paramsSchemaOf = (names: readonly string[]) =>
  d.struct(
    Object.fromEntries(names.map((name) => [paramInShader(name), d.f32])),
  );

export const effectLayoutOf = (names: readonly string[]) =>
  tgpu
    .bindGroupLayout({
      drawing: { uniform: DrawingSchema },
      params: { uniform: paramsSchemaOf(names) },
      source: { texture: d.texture2d(d.f32) },
      target: {
        storageTexture: d.textureStorage2d(TargetFormat, "write-only"),
      },
    })
    .$idx(0);

/** How many pixels one invocation of the shader is for, along a side. */
export const EffectTile = 8;
