import tgpu, { d } from "typegpu";
import { LevelTable } from "../plugins/level-curve";

/**
 * What the shader of an added effect is given, and in which places. It is apart
 * from the rest since it is on both sides of the wall: what turns the effect
 * into a shader goes by it, and so does what draws with that shader.
 */

/**
 * A change of what is here makes every shader from before it useless. Only more
 * at the end of a struct does not: they don't read it.
 */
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
  /** How many times the pass was drawn before, for one that is drawn often. */
  round: d.f32,
  /** How many pixels of the drawing one of the photo takes, along a side. */
  scale: d.f32,
});

/** What a shader calls a slider, whose own name may be a word of WGSL. */
export const paramInShader = (name: string) => `slider_${name}`;

/** The values of the sliders, by what a shader calls them. */
export const paramsInShader = (
  names: readonly string[],
  values: Readonly<Record<string, number>>,
) =>
  Object.fromEntries(
    names.map((name) => [paramInShader(name), values[name] ?? 0]),
  );

/**
 * The function of an effect that makes each color from that color alone. It is
 * given the color, its place from 0 to 1, one number for each slider, and then
 * the heights of its curves, if it has some.
 */
export const ColorsMain = "colors_main";

/** One number for each slider, in their order. */
export const paramsSchemaOf = (names: readonly string[]) =>
  d.struct(
    Object.fromEntries(names.map((name) => [paramInShader(name), d.f32])),
  );

/** What an effect of colors is given: its sliders, and heights of its curves. */
export const ColorsSchemaOf = (names: readonly string[], hasCurves: boolean) =>
  d.struct({
    ...paramsSchemaOf(names).propTypes,
    ...(hasCurves && { levels: LevelTable }),
  });

/** With curves, their heights are in a place of their own, after all others. */
export const effectLayoutOf = (names: readonly string[], hasCurves = false) =>
  tgpu
    .bindGroupLayout({
      drawing: { uniform: DrawingSchema },
      params: { uniform: paramsSchemaOf(names) },
      source: { texture: d.texture2d(d.f32) },
      target: {
        storageTexture: d.textureStorage2d(TargetFormat, "write-only"),
      },
      ...(hasCurves && { levels: { uniform: LevelTable } }),
    })
    .$idx(0);

/** What a shader calls the drawing of a pass. */
export const passInShader = (name: string) => `pass_${name}`;

/** What the passes before drew, in their order. Only there if there are some. */
export const passesLayoutOf = (names: readonly string[]) =>
  tgpu
    .bindGroupLayout(
      Object.fromEntries(
        names.map((name) => [
          passInShader(name),
          { texture: d.texture2d(d.f32) },
        ]),
      ),
    )
    .$idx(1);

/** What a shader calls a picture of the effect. */
export const pictureInShader = (name: string) => `picture_${name}`;

/** The pictures of an effect, in their order. Only there if there are some. */
export const picturesLayoutOf = (names: readonly string[]) =>
  tgpu
    .bindGroupLayout(
      Object.fromEntries(
        names.map((name) => [
          pictureInShader(name),
          { texture: d.texture2d(d.f32) },
        ]),
      ),
    )
    .$idx(2);

/** What pictures are read with, between their pixels. There if they are. */
export const samplerLayout = tgpu
  .bindGroupLayout({ smooth: { sampler: "filtering" } })
  .$idx(3);

/** How many pixels one invocation of the shader is for, along a side. */
export const EffectTile = 8;
