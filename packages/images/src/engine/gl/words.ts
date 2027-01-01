import type * as types from "typegpu/data";
import { d } from "typegpu";

/**
 * Buffers in WebGL. It has none that a shader can read by index, so their bytes
 * travel as they are, as whole numbers: in a texture, or as uniforms for a small
 * one. This writes the GLSL that makes values of them again.
 */

/** Bytes of a texel, or of a uniform: four whole numbers of 32 bits. */
export const TexelBytes = 16;
const WordBytes = 4;
const TexelWords = TexelBytes / WordBytes;

/** Texels in a row of a texture that holds a buffer. Every device has as many. */
export const TexelsAcross = 1024;

/** Where the numbers of a buffer come from, in GLSL: four by their place. */
type TexelAt = (texel: string) => string;

/** How a value is made of the words that hold it. */
const Numbers: Readonly<Record<string, readonly [string, number]>> = {
  f32: ["uintBitsToFloat", 1],
  vec2f: ["uintBitsToFloat", 2],
  vec3f: ["uintBitsToFloat", 3],
  vec4f: ["uintBitsToFloat", 4],
  u32: ["", 1],
  vec2u: ["uvec2", 2],
  vec3u: ["uvec3", 3],
  vec4u: ["uvec4", 4],
  i32: ["int", 1],
  vec2i: ["ivec2", 2],
  vec3i: ["ivec3", 3],
  vec4i: ["ivec4", 4],
};

/** A place in a buffer: `at` in GLSL, and so many words after that. */
export interface Place {
  readonly at: string;
  readonly words: number;
}

const after = ({ at, words }: Place, more: number): Place => ({
  ...{ at, words: words + more },
});

/** The words at a place, which are never in two texels at once. */
function wordsAt(texelAt: TexelAt, { at, words }: Place, count: number) {
  if (at === "") {
    const first = words % TexelWords;
    const texel = texelAt(`${Math.floor(words / TexelWords)}`);
    return `${texel}.${"xyzw".slice(first, first + count)}`;
  }
  const word = `(${at} + ${words})`;
  const texel = texelAt(`(${word} >> 2)`);
  if (count >= 3) return `${texel}.${"xyzw".slice(0, count)}`;
  const one = `${texel}[${word} & 3]`;
  return count === 1 ? one : `uvec2(${one}, ${texel}[(${word} & 3) + 1])`;
}

/** The bytes that a value takes, and what it starts at a multiple of. */
export function spanOf(type: types.BaseData) {
  // Each type in the layout of a group is one that a buffer can hold.
  // eslint-disable-next-line ts/consistent-type-assertions
  const held = type as types.AnyWgslData;
  return { size: d.sizeOf(held), alignment: d.alignmentOf(held) };
}

/** Each field of a struct, and how many words come before it. */
export function fieldsOf(schema: types.WgslStruct) {
  let bytes = 0;
  return Object.entries(schema.propTypes).map(([name, type]) => {
    const { size, alignment } = spanOf(type);
    const start = Math.ceil(bytes / alignment) * alignment;
    bytes = start + size;
    return { name, type, words: start / WordBytes };
  });
}

/** Words from one element of an array to the next. */
export function strideOf(element: types.BaseData): number {
  const { size, alignment } = spanOf(element);
  return (Math.ceil(size / alignment) * alignment) / WordBytes;
}

/** How the GLSL of a value is written. */
export interface Writing {
  readonly texelAt: TexelAt;
  /** What a type is called in the shader. */
  readonly nameOf: (type: types.BaseData) => string;
  /** What stands in for a list. Without it, lists are read whole. */
  readonly listAt?: (element: types.BaseData, at: string) => string;
}

/** GLSL for a place, as a whole number of words. */
const placeOf = ({ at, words }: Place) =>
  at ? `${at} + ${words}` : `${words}`;

function listOf(list: types.WgslArray, place: Place, writing: Writing): string {
  const { elementType, elementCount } = list;
  if (writing.listAt) return writing.listAt(elementType, placeOf(place));
  const stride = strideOf(elementType);
  const values = Array.from({ length: elementCount }, (_, i) =>
    valueAt(elementType, after(place, i * stride), writing),
  );
  const name = writing.nameOf(elementType);
  return `${name}[${elementCount}](${values.join(", ")})`;
}

/** GLSL for the value of a type at a place of a buffer. */
export function valueAt(
  type: types.BaseData,
  place: Place,
  writing: Writing,
): string {
  if (d.isWgslStruct(type)) {
    const fields = fieldsOf(type).map((one) =>
      valueAt(one.type, after(place, one.words), writing),
    );
    return `${writing.nameOf(type)}(${fields.join(", ")})`;
  }
  if (d.isWgslArray(type)) return listOf(type, place, writing);
  const number = Numbers[type.type];
  if (!number) throw new Error(`WebGL can't read ${type.type} from a buffer`);
  const [make, count] = number;
  return `${make}(${wordsAt(writing.texelAt, place, count)})`;
}
