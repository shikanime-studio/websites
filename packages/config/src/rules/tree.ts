import type { AST } from "eslint";

/** A piece of code, as ESLint gives it. What it holds depends on its type. */
export interface Part {
  readonly type: string;
  readonly loc?: AST.SourceLocation | null | undefined;
  readonly range?: AST.Range | undefined;
}

export const isPart = (value: unknown): value is Part =>
  typeof value === "object" && value !== null && "type" in value;

const held = (part: object | undefined, key: string): unknown =>
  part && Reflect.get(part, key);

/** What it holds there, if that is code. */
export function partOf(part: object | undefined, key: string) {
  const value = held(part, key);
  return isPart(value) ? value : undefined;
}

/** All that it holds there: its arguments, attributes or children. */
export function partsOf(part: object | undefined, key: string): Part[] {
  const value = held(part, key);
  return Array.isArray(value) ? value.filter(isPart) : [];
}

/** The text that it holds there, such as its `name`. */
export function wordOf(part: object | undefined, key: string) {
  const value = held(part, key);
  return typeof value === "string" ? value : undefined;
}

/** What a name says: `b` in `b`, in `a.b` and in `<a.b>`. */
export function nameOf(part: Part | undefined): string | undefined {
  if (!part) return undefined;
  const property = partOf(part, "property");
  return property ? nameOf(property) : wordOf(part, "name");
}

/** What it is in, the nearest first. */
export function* around(part: object): Generator<Part> {
  let next = partOf(part, "parent");
  while (next) {
    yield next;
    next = partOf(next, "parent");
  }
}

const functions: ReadonlySet<string> = new Set([
  "ArrowFunctionExpression",
  "FunctionExpression",
  "FunctionDeclaration",
]);
export const isFunction = (part: Part | undefined) =>
  part !== undefined && functions.has(part.type);

const listing: ReadonlySet<string> = new Set(["map", "flatMap", "from"]);

/** Whether a function gives an element for each of a list. */
export function isForEach(part: Part): boolean {
  const call = partOf(part, "parent");
  if (!isFunction(part) || call?.type !== "CallExpression") return false;
  return (
    partsOf(call, "arguments").includes(part) &&
    listing.has(nameOf(partOf(call, "callee")) ?? "")
  );
}
