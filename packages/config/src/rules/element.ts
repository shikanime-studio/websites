import type { Part } from "./tree";
import {
  inputRoles,
  interactiveElements,
  interactiveRoles,
  isPlainRole,
  ownRoles,
  plainElements,
  silentElements,
  unseenElements,
} from "./html";
import { partOf, partsOf, wordOf } from "./tree";

/** What an attribute says, where only running the code can tell. */
export const Computed = Symbol("computed");
type Said = string | number | boolean | null | undefined | typeof Computed;

const isWord = (value: unknown): value is string | number | boolean =>
  typeof value === "string" ||
  typeof value === "number" ||
  typeof value === "boolean";

/** The value of code that is one, such as `"a"`, `{12}`, `{-1}` or `{null}`. */
function valueOf(code: Part | undefined): Said {
  if (code?.type === "JSXExpressionContainer")
    return valueOf(partOf(code, "expression"));
  if (code?.type === "Literal") {
    const value: unknown = Reflect.get(code, "value");
    return value === null || isWord(value) ? value : Computed;
  }
  if (code?.type === "UnaryExpression" && wordOf(code, "operator") === "-") {
    const value = valueOf(partOf(code, "argument"));
    return typeof value === "number" ? -value : Computed;
  }
  const isNothing =
    code?.type === "Identifier" && wordOf(code, "name") === "undefined";
  return isNothing ? undefined : Computed;
}

const attributeOf = (tag: object, name: string) =>
  partsOf(tag, "attributes").find(
    (one) => wordOf(partOf(one, "name"), "name") === name,
  );

/** What an attribute says. One that is not there says `undefined`. */
export function said(tag: object, name: string): Said {
  const attribute = attributeOf(tag, name);
  if (!attribute) return undefined;
  const value = partOf(attribute, "value");
  return value ? valueOf(value) : true;
}

/** Whether an attribute is there, and says something. */
export const says = (tag: object, name: string) =>
  (said(tag, name) ?? "") !== "";

export const hasSpread = (tag: object) =>
  partsOf(tag, "attributes").some(({ type }) => type === "JSXSpreadAttribute");

/** `div` in `<div>`. What is a component has no name here. */
export function elementOf(tag: object): string | undefined {
  const name = wordOf(partOf(tag, "name"), "name");
  const isKnown =
    name !== undefined &&
    [interactiveElements, plainElements, silentElements, unseenElements].some(
      (all) => all.has(name),
    );
  return isKnown ? name : undefined;
}

/** The role that it gives itself. */
export const roleOf = (tag: object) => said(tag, "role");

/** The role that it has without saying so. */
export function ownRoleOf(tag: object): string | undefined {
  const element = elementOf(tag) ?? "";
  const type = said(tag, "type");
  if (element === "a" || element === "area")
    return says(tag, "href") ? "link" : undefined;
  if (element === "input")
    return (typeof type === "string" && inputRoles[type]) || "textbox";
  if (element === "img") return said(tag, "alt") === "" ? undefined : "img";
  return ownRoles[element];
}

export const isHidden = (tag: object) =>
  said(tag, "aria-hidden") === true ||
  said(tag, "aria-hidden") === "true" ||
  (elementOf(tag) === "input" && said(tag, "type") === "hidden");

const forLooks = /^(?:none|presentation)$/;
/** What says of itself that it is there for the look only. */
export const isForLooks = (tag: object) =>
  isHidden(tag) || forLooks.test(String(roleOf(tag)));

/** An element that takes a press by itself. */
export function isInteractive(tag: object): boolean {
  const element = elementOf(tag) ?? "";
  if (element === "a" || element === "area") return says(tag, "href");
  return interactiveElements.has(element);
}
export const isPlain = (tag: object) =>
  plainElements.has(elementOf(tag) ?? "") && !isInteractive(tag);

export const hasInteractiveRole = (tag: object) =>
  interactiveRoles.has(String(roleOf(tag)));
export const hasPlainRole = (tag: object) => isPlainRole(String(roleOf(tag)));

/** Whether there is something in it to read. A component is taken to be. */
export function hasContent(tag: object): boolean {
  const isRead = (child: Part) => {
    if (child.type === "JSXElement")
      return !isHidden(partOf(child, "openingElement") ?? child);
    if (child.type === "JSXText")
      return (wordOf(child, "value") ?? "").trim() !== "";
    const value = valueOf(child);
    return value !== undefined && value !== null && value !== false;
  };
  return (
    hasSpread(tag) ||
    says(tag, "children") ||
    says(tag, "dangerouslySetInnerHTML") ||
    partsOf(partOf(tag, "parent"), "children").some(isRead)
  );
}

/** The elements within it, however deep, from this one on. */
export function* within(element: Part): Generator<Part> {
  yield element;
  for (const child of partsOf(element, "children")) yield* within(child);
}
