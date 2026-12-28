/**
 * What the code of an effect can get at from the values that it has. Every
 * value of JavaScript leads to `Function` by a few names, and that one runs any
 * text as code. So those names lead nowhere here.
 */

const Closed = new Set(["constructor", "prototype"]);

/** Names that lead out of a value, to what all values share. */
export const isClosed = (name: string): boolean =>
  Closed.has(name) || name.startsWith("__");

type Func = (...args: readonly unknown[]) => unknown;
export const isFunction = (value: unknown): value is Func =>
  typeof value === "function";

const closed = (name: string) =>
  new TypeError(`An effect can't use the name ${name}`);

/** The name in `value[key]`, which is made only once. */
export function nameOf(key: unknown): string {
  const name = String(key);
  if (isClosed(name)) throw closed(name);
  return name;
}

/** Where the methods of a value are, also those of a number or a text. */
export const objectOf = (value: NonNullable<unknown>): object =>
  // eslint-disable-next-line unicorn/new-for-builtins -- It keeps an object.
  Object(value);

export function readFrom(value: unknown, key: unknown): unknown {
  const name = nameOf(key);
  if (value === undefined || value === null) {
    throw new TypeError(`Can't read ${name} of ${String(value)}`);
  }
  // `call` and its kind would run a function on a value of one's choice.
  if (isFunction(value)) {
    const own = name !== "caller" && name !== "arguments";
    return own && Object.hasOwn(value, name)
      ? Reflect.get(value, name)
      : undefined;
  }
  return Reflect.get(objectOf(value), name, value);
}

/** The arrays and objects of an effect, and none that others gave it. */
export class Made {
  readonly #all = new WeakSet<object>();

  add<A extends object>(value: A): A {
    this.#all.add(value);
    return value;
  }

  write(target: unknown, key: unknown, value: unknown): void {
    const name = nameOf(key);
    Reflect.set(this.#own(target, name), name, value);
  }

  remove(target: unknown, key: unknown): boolean {
    const name = nameOf(key);
    return Reflect.deleteProperty(this.#own(target, name), name);
  }

  #own(target: unknown, name: string): object {
    const isObject = typeof target === "object" && target !== null;
    // Methods of arrays make arrays, which nobody else has.
    if (isObject && (Array.isArray(target) || this.#all.has(target))) {
      return target;
    }
    throw new TypeError(`An effect can't change ${name} of what it was given`);
  }
}

/** What there is without an import. Nothing in it reaches out or runs text. */
export const Globals: ReadonlyMap<string, unknown> = new Map<string, unknown>([
  ["undefined", undefined],
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["Math", Math],
  ["Number", Number],
  ["String", String],
  ["Boolean", Boolean],
  ["Array", Array],
  ["Map", Map],
  ["Set", Set],
  ["Error", Error],
  ["TypeError", TypeError],
  ["RangeError", RangeError],
  // The rest of it hands out what values share.
  [
    "Object",
    Object.freeze({
      entries: Object.entries,
      fromEntries: Object.fromEntries,
      keys: Object.keys,
      values: Object.values,
    }),
  ],
]);

/** What can follow `new`. */
export function construct(value: unknown, args: readonly unknown[]): unknown {
  switch (value) {
    case Array:
      return Reflect.construct(Array, args);
    case Map:
      return Reflect.construct(Map, args);
    case Set:
      return Reflect.construct(Set, args);
    case Error:
      return Reflect.construct(Error, args);
    case TypeError:
      return Reflect.construct(TypeError, args);
    case RangeError:
      return Reflect.construct(RangeError, args);
    default:
      throw new TypeError("An effect can't use new for this");
  }
}
