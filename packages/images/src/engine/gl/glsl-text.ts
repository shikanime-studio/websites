/** Finding places in the text of a shader that was made by TypeGPU. */

/** The fields that are read of a thing, such as `.size.x`. */
const Chain = /^(?:\.\w+)*/;

/** Where the bracket that opens at `start` closes. */
function closeOf(code: string, start: number): number {
  let depth = 0;
  for (let at = start; at < code.length; at++) {
    if (code[at] === "[") depth++;
    if (code[at] === "]" && --depth === 0) return at;
  }
  throw new Error("A bracket is open in a shader");
}

/** An element of a list, and the fields that are read of it. */
export interface Lookup {
  readonly index: string;
  readonly fields: readonly string[];
}

/**
 * Replaces each `name[index].field.field` of a shader by what `read` makes of it.
 * `read` says how many of the fields it took; the rest stays. What is in the
 * index is replaced as well.
 */
export function replaceLookups(
  code: string,
  name: string,
  read: (lookup: Lookup) => { readonly value: string; readonly taken: number },
): string {
  const start = new RegExp(`(?<![\\w.])${name}\\[`).exec(code);
  if (!start) return code;
  const open = start.index + name.length;
  const close = closeOf(code, open);
  const index = replaceLookups(code.slice(open + 1, close), name, read);
  const rest = code.slice(close + 1);
  const chain = Chain.exec(rest)?.[0] ?? "";
  const fields = chain.split(".").slice(1);
  const { value, taken } = read({ index, fields });
  const left = fields.slice(taken).map((field) => `.${field}`);
  const tail = replaceLookups(rest.slice(chain.length), name, read);
  return `${code.slice(0, start.index)}${value}${left.join("")}${tail}`;
}

/**
 * A copy of an element, `Type copy = name[index];`, holds all that is in it, and
 * its shader reads one field. This reads that from the list itself.
 */
export function withoutCopies(code: string, name: string): string {
  const copy = new RegExp(`\\w+ (\\w+) = (${name}\\[\\w+\\]);\\n`).exec(code);
  if (!copy) return code;
  const [whole, own, element] = copy;
  const start = copy.index + whole.length;
  // To the end of the block that it is in.
  let depth = 0;
  let end = start;
  while (end < code.length && depth >= 0) {
    if (code[end] === "{") depth++;
    if (code[end] === "}") depth--;
    end++;
  }
  const block = code.slice(start, end);
  const uses = new RegExp(`(?<![\\w.])${own}\\b(?!\\.)`).test(block);
  const before = code.slice(0, copy.index);
  const rest = withoutCopies(code.slice(end), name);
  const read = uses
    ? `${whole}${block}`
    : block.replace(new RegExp(`(?<![\\w.])${own}\\.`, "g"), `${element}.`);
  return `${before}${read}${rest}`;
}
