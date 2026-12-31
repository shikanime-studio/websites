import type * as t from "@babel/types";
import { isFunction, nameOf } from "./reach";
import { unsupported } from "./refused";

const primitiveOf = (value: unknown): unknown =>
  (typeof value === "object" && value !== null) || isFunction(value)
    ? String(value)
    : value;

function add(left: unknown, right: unknown): unknown {
  const a = primitiveOf(left);
  const b = primitiveOf(right);
  return typeof a === "string" || typeof b === "string"
    ? String(a) + String(b)
    : Number(a) + Number(b);
}

function isLess(left: unknown, right: unknown): boolean {
  const a = primitiveOf(left);
  const b = primitiveOf(right);
  return typeof a === "string" && typeof b === "string"
    ? a < b
    : Number(a) < Number(b);
}

const isSame = (left: unknown, right: unknown): boolean =>
  // eslint-disable-next-line eqeqeq -- What the effect wrote.
  left == right;

/** Neither less nor more, which is also so for text and the number in it. */
function equals(left: unknown, right: unknown): boolean {
  const a = primitiveOf(left);
  const b = primitiveOf(right);
  return typeof a === "string" && typeof b === "string"
    ? a === b
    : Number(a) === Number(b);
}

function isNamedIn(left: unknown, right: unknown): boolean {
  if (typeof right === "object" && right !== null) return nameOf(left) in right;
  throw new TypeError("Only objects have names in them");
}

type Operation = (left: unknown, right: unknown) => unknown;

const onNumbers =
  (run: (left: number, right: number) => number): Operation =>
  (left, right) =>
    run(Number(left), Number(right));

/** A map and no object, so that a name in an effect finds nothing else. */
const Operations: ReadonlyMap<string, Operation> = new Map<string, Operation>([
  ["+", add],
  ["-", onNumbers((left, right) => left - right)],
  ["*", onNumbers((left, right) => left * right)],
  ["/", onNumbers((left, right) => left / right)],
  ["%", onNumbers((left, right) => left % right)],
  ["**", onNumbers((left, right) => left ** right)],
  ["&", onNumbers((left, right) => left & right)],
  ["|", onNumbers((left, right) => left | right)],
  ["^", onNumbers((left, right) => left ^ right)],
  ["<<", onNumbers((left, right) => left << right)],
  [">>", onNumbers((left, right) => left >> right)],
  [">>>", onNumbers((left, right) => left >>> right)],
  ["===", (left, right) => left === right],
  ["!==", (left, right) => left !== right],
  ["==", isSame],
  ["!=", (left, right) => !isSame(left, right)],
  ["<", isLess],
  [">", (left, right) => isLess(right, left)],
  ["<=", (left, right) => isLess(left, right) || equals(left, right)],
  [">=", (left, right) => isLess(right, left) || equals(left, right)],
  ["in", isNamedIn],
  ["instanceof", (left, right) => isFunction(right) && left instanceof right],
]);

/** What two values give, as in JavaScript. */
export function calculate(
  node: t.Node,
  operator: string,
  left: unknown,
  right: unknown,
): unknown {
  const operation = Operations.get(operator);
  if (operation === undefined) throw unsupported(node);
  return operation(left, right);
}

export const isMissing = (value: unknown): value is null | undefined =>
  value === null || value === undefined;

/** Whether the first value of `&&`, `||` or `??` is the answer. */
export function isDecided(
  operator: "&&" | "||" | "??",
  value: unknown,
): boolean {
  switch (operator) {
    case "&&":
      return !value;
    case "||":
      return Boolean(value);
    case "??":
      return !isMissing(value);
  }
}
