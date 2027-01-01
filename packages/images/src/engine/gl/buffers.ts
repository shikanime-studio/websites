import type * as types from "typegpu/data";
import type { Declared, Notes } from "./noting";
import { d } from "typegpu";
import { replaceLookups, withoutCopies } from "./glsl-text";
import { elementOf, typesIn } from "./noting";
import {
  fieldsOf,
  spanOf,
  strideOf,
  TexelBytes,
  TexelsAcross,
  valueAt,
} from "./words";

/** How shaders in GLSL read the buffers that TypeGPU gives them. */

/** A shader, and what has to be added to it. */
export interface Patched {
  readonly code: string;
  /** Before all else. */
  readonly types: readonly string[];
  /** Where the buffer is declared. */
  readonly declarations: readonly string[];
  /** At the start of the shader. */
  readonly start: readonly string[];
}

/** The uniform with the words of a buffer. */
export const wordsOf = (name: string) => `${name}_words`;

const nameIn = (typeNames: Notes["typeNames"]) => (type: types.BaseData) => {
  const name = typeNames.get(type);
  if (name === undefined) throw new Error(`${type.type} has no name`);
  return name;
};
type NameOf = ReturnType<typeof nameIn>;

/** A uniform is made whole once, before the shader starts. */
export function patchUniform(
  code: string,
  { name, type }: Declared,
  typeNames: Notes["typeNames"],
): Patched {
  const nameOf = nameIn(typeNames);
  const words = wordsOf(name);
  const texels = Math.ceil(spanOf(type).size / TexelBytes);
  const texelAt = (texel: string) => `${words}[${texel}]`;
  const value = valueAt(type, { at: "", words: 0 }, { texelAt, nameOf });
  return {
    ...{ code, types: [] },
    declarations: [
      `uniform uvec4 ${words}[${texels}];`,
      `${nameOf(type)} ${name};`,
    ],
    start: [`${name} = ${value};`],
  };
}

/** Four words of a buffer that is held in a texture. */
const inTexture = (name: string) => (texel: string) => {
  const at = `ivec2((${texel}) % ${TexelsAcross}, (${texel}) / ${TexelsAcross})`;
  return `texelFetch(${wordsOf(name)}, ${at}, 0)`;
};

const listName = (element: string) => `ListOf_${element}`;

interface InnerList {
  /** The struct that it is in, and how it is called there. */
  readonly struct: string;
  readonly field: string;
  readonly element: types.BaseData;
}

const innerListsOf = (element: types.BaseData, nameOf: NameOf): InnerList[] =>
  typesIn(element)
    .filter(d.isWgslStruct)
    .flatMap((struct) =>
      Object.entries(struct.propTypes).flatMap(([field, type]) =>
        d.isWgslArray(type)
          ? [{ struct: nameOf(struct), field, element: type.elementType }]
          : [],
      ),
    );

/** Has a struct carry where a list starts, and its readers go by that. */
function withoutInnerList(
  code: string,
  { struct, field }: InnerList,
  name: string,
): string {
  const declared = new RegExp(
    `(struct ${struct} \\{[^}]*?)\\w+ ${field}\\[\\d+\\];`,
  );
  const use = new RegExp(`(?<![\\w.])(\\w+(?:\\.\\w+)*)\\.${field}\\[`);
  let changed = code.replace(declared, `$1${listName(name)} ${field};`);
  for (let found = use.exec(changed); found; found = use.exec(changed)) {
    const list = `${found[1]}.${field}`;
    changed = replaceLookups(changed, list, ({ index }) => ({
      ...{ value: `item_in(${list}, int(${index}))`, taken: 0 },
    }));
  }
  return changed;
}

/** What reads an element of a list by its place, or one field of that. */
function readersIn(code: string, { name, type }: Declared, nameOf: NameOf) {
  const element = elementOf(type);
  const at = `at * ${strideOf(element)}`;
  const texelAt = inTexture(name);
  const listAt = (inner: types.BaseData, place: string) =>
    `${listName(nameOf(inner))}(${place})`;
  const readers = new Map<string, string>();
  const read = replaceLookups(code, name, ({ index, fields }) => {
    let [found, words, taken] = [element, 0, 0];
    for (const field of fields) {
      if (!d.isWgslStruct(found)) break;
      const next = fieldsOf(found).find((one) => one.name === field);
      if (!next) break;
      [found, words, taken] = [next.type, words + next.words, taken + 1];
    }
    const reader = [`${name}_at`, ...fields.slice(0, taken)].join("_");
    const value = valueAt(found, { at, words }, { texelAt, nameOf, listAt });
    const head = `${nameOf(found)} ${reader}(int at)`;
    readers.set(reader, `${head} { return ${value}; }`);
    return { value: `${reader}(int(${index}))`, taken };
  });
  return { code: read, readers: [...readers.values()] };
}

/**
 * A list stays in its texture, and is read from there by element and field. A
 * list within an element would take as long to copy as to read, and that for
 * every pixel, so what is copied is where it starts.
 */
export function patchStorage(
  code: string,
  one: Declared,
  typeNames: Notes["typeNames"],
): Patched {
  const nameOf = nameIn(typeNames);
  const inner = innerListsOf(elementOf(one.type), nameOf);
  const flat = inner.reduce(
    (text, list) => withoutInnerList(text, list, nameOf(list.element)),
    withoutCopies(code, one.name),
  );
  const elements = new Map(
    inner.map(({ element }) => [nameOf(element), element]),
  );
  const itemReaders = Array.from(elements, ([name, element]) => {
    const place = { at: `list.at + at * ${strideOf(element)}`, words: 0 };
    const writing = { texelAt: inTexture(one.name), nameOf };
    const head = `${name} item_in(${listName(name)} list, int at)`;
    return `${head} { return ${valueAt(element, place, writing)}; }`;
  });
  const { code: read, readers } = readersIn(flat, one, nameOf);
  return {
    code: read,
    types: Array.from(
      elements.keys(),
      (name) => `struct ${listName(name)} { int at; };`,
    ),
    declarations: [
      `uniform usampler2D ${wordsOf(one.name)};`,
      ...itemReaders,
      ...readers,
    ],
    start: [],
  };
}
