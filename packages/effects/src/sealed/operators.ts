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

/** What two values give, as in JavaScript. */
export function calculate(
  node: t.Node,
  operator: string,
  left: unknown,
  right: unknown,
): unknown {
  switch (operator) {
    case "+":
      return add(left, right);
    case "-":
      return Number(left) - Number(right);
    case "*":
      return Number(left) * Number(right);
    case "/":
      return Number(left) / Number(right);
    case "%":
      return Number(left) % Number(right);
    case "**":
      return Number(left) ** Number(right);
    case "&":
      return Number(left) & Number(right);
    case "|":
      return Number(left) | Number(right);
    case "^":
      return Number(left) ^ Number(right);
    case "<<":
      return Number(left) << Number(right);
    case ">>":
      return Number(left) >> Number(right);
    case ">>>":
      return Number(left) >>> Number(right);
    case "===":
      return left === right;
    case "!==":
      return left !== right;
    case "==":
      return isSame(left, right);
    case "!=":
      return !isSame(left, right);
    case "<":
      return isLess(left, right);
    case ">":
      return isLess(right, left);
    case "<=":
      return isLess(left, right) || equals(left, right);
    case ">=":
      return isLess(right, left) || equals(left, right);
    case "in":
      if (typeof right === "object" && right !== null) {
        return nameOf(left) in right;
      }
      throw new TypeError("Only objects have names in them");
    case "instanceof":
      return isFunction(right) && left instanceof right;
    default:
      throw unsupported(node);
  }
}

/** Neither less nor more, which is also so for text and the number in it. */
function equals(left: unknown, right: unknown): boolean {
  const a = primitiveOf(left);
  const b = primitiveOf(right);
  return typeof a === "string" && typeof b === "string"
    ? a === b
    : Number(a) === Number(b);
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
