import type { Rule } from "eslint";
import type { Refused } from "./refused";
import type { Part } from "./tree";
import {
  Computed,
  elementOf,
  hasContent,
  hasInteractiveRole,
  hasPlainRole,
  hasSpread,
  isForLooks,
  isHidden,
  isInteractive,
  isPlain,
  ownRoleOf,
  roleOf,
  said,
  says,
  within,
} from "./element";
import {
  filled,
  interactiveRoles,
  isAria,
  isAriaOf,
  isPlainRole,
  isRole,
  neededByRole,
  unseenElements,
} from "./html";
import { refusing } from "./refused";
import { nameOf, partOf, partsOf, wordOf } from "./tree";

/** What is wrong with an element, looked for in each tag that opens one. */
interface Wrong {
  /** Which elements, as a selector for their name. */
  readonly of?: string;
  /** The attribute that is wrong, to point at. */
  readonly on?: string;
  readonly when: (tag: object) => boolean;
  readonly message: string;
}

const pressing = ["onClick", "onMouseDown", "onMouseUp"];
const typing = ["onKeyDown", "onKeyUp", "onKeyPress"];

const listens = (tag: object, to: readonly string[]) =>
  to.some((name) => (said(tag, name) ?? null) !== null);

const isNamed = (tag: object) =>
  says(tag, "aria-label") || says(tag, "aria-labelledby");

/** An address that leads nowhere. */
const nowhere = /^(?:#?$|\W*javascript:)/;

const ariaOf = (tag: object) =>
  partsOf(tag, "attributes")
    .map((one) => wordOf(partOf(one, "name"), "name") ?? "")
    .filter((name) => name.startsWith("aria-"));

const isComputed = (tag: object, name: string) => said(tag, name) === Computed;

/** What may take keys as well, as what is in it is what is used. */
const passesOn: Readonly<Record<string, readonly string[]>> = {
  dialog: typing,
};

const pressedWithoutRole = (tag: object) =>
  elementOf(tag) !== undefined &&
  listens(tag, [...pressing, ...typing]) &&
  !isForLooks(tag) &&
  !isInteractive(tag) &&
  !isPlain(tag) &&
  !hasInteractiveRole(tag) &&
  !hasPlainRole(tag) &&
  !isComputed(tag, "role");

function pressedThoughPlain(tag: object): boolean {
  if (!isPlain(tag) && !hasPlainRole(tag)) return false;
  const passed = passesOn[elementOf(tag) ?? ""] ?? [];
  const heard = [...pressing, ...typing].filter((on) => !passed.includes(on));
  return (
    elementOf(tag) !== undefined &&
    listens(tag, heard) &&
    !isForLooks(tag) &&
    !isInteractive(tag) &&
    !hasInteractiveRole(tag) &&
    !isComputed(tag, "role") &&
    !says(tag, "contentEditable")
  );
}

/** Lists and tables that may become something to choose from. */
const choices = "listbox menu menubar radiogroup tablist tree treegrid";
const mayBecome: Readonly<Record<string, string>> = {
  ul: choices,
  ol: choices,
  li: "menuitem menuitemradio menuitemcheckbox option row tab treeitem",
  table: "grid",
  td: "gridcell",
  fieldset: "radiogroup presentation",
  tr: "none presentation",
  canvas: "img",
};
const mayBe = (tag: object, role: string) =>
  mayBecome[elementOf(tag) ?? ""]?.split(" ").includes(role) ?? false;

const changesKind = (tag: object) => {
  const role = roleOf(tag);
  if (typeof role !== "string" || mayBe(tag, role)) return false;
  return (
    (isInteractive(tag) && isPlainRole(role)) ||
    (isPlain(tag) && interactiveRoles.has(role))
  );
};

const controls = /^(?:input|meter|output|progress|select|textarea)$/;

const tagOf = (part: Part) => partOf(part, "openingElement");
const isShown = (part: Part) =>
  part.type === "JSXExpressionContainer" ||
  (part.type === "JSXText" && (wordOf(part, "value") ?? "").trim() !== "");

/** Whether a part may hold words. What is in a component can't be seen. */
function mayHaveWords(part: Part): boolean {
  const tag = tagOf(part);
  if (!tag) return isShown(part);
  const isComponent = elementOf(tag) === undefined;
  return isComponent || isNamed(tag) || says(tag, "alt") || hasSpread(tag);
}

const mayBeControl = (part: Part) =>
  part.type === "JSXExpressionContainer" ||
  controls.test(nameOf(partOf(tagOf(part), "name")) ?? "");

/** A label without words, or without anything that it is the label of. */
function labelsNothing(tag: object): boolean {
  const label = partOf(tag, "parent");
  const parts = label ? [...within(label)] : [];
  const isFor =
    says(tag, "htmlFor") || hasSpread(tag) || parts.some(mayBeControl);
  return !isFor || !parts.some(mayHaveWords);
}

const isTrack = (tag: object) =>
  wordOf(partOf(tag, "name"), "name") === "track" &&
  said(tag, "kind") === "captions";
const hasCaptions = (tag: object) =>
  partsOf(partOf(tag, "parent"), "children").some((child) =>
    isTrack(partOf(child, "openingElement") ?? child),
  );

/** Whose it is, and where, in front of what is filled in. */
const whose = /^(?:section-.*|shipping|billing|home|work|mobile|fax|pager)$/;
const isFilledWith = (value: string) =>
  value.split(" ").every((word) => whose.test(word) || filled.has(word));

const drawn = /\b(?:image|photo|picture)\b/i;

/** A box that is ticked, or a list that is open, without saying so. */
const hasStateItself = (tag: object) =>
  elementOf(tag) === "select" || ownRoleOf(tag) === "checkbox";

/** What someone can't use who doesn't see the page, or has no mouse. */
export const a11y = {
  alt: {
    of: "/^(img|area|input|object)$/",
    when: (tag) => {
      const element = elementOf(tag);
      if (element === "input" && said(tag, "type") !== "image") return false;
      if (isNamed(tag)) return false;
      if (element === "object") return !says(tag, "title") && !hasContent(tag);
      const alt = said(tag, "alt");
      return alt === undefined || alt === null || alt === true;
    },
    message:
      'Say in `alt` what it shows, or `alt=""` if it is only decoration.',
  },
  "alt-words": {
    of: "'img'",
    when: (tag) => !isHidden(tag) && drawn.test(String(said(tag, "alt"))),
    message: "It is read out as a picture already: say what it shows.",
  },
  "link-content": {
    of: "'a'",
    when: (tag) => !hasContent(tag) && !isNamed(tag) && !says(tag, "title"),
    message: "Give the link words, or an `aria-label`.",
  },
  "link-address": {
    of: "'a'",
    when: (tag) => {
      const to = said(tag, "href");
      if (to === undefined || to === null) return !hasSpread(tag);
      return typeof to === "string" && nowhere.test(to);
    },
    message: "Give the link an address, or use a button.",
  },
  "heading-content": {
    of: "/^h[1-6]$/",
    when: (tag) => !hasContent(tag),
    message: "Give the heading words.",
  },
  "active-focus": {
    when: (tag) =>
      elementOf(tag) !== undefined &&
      says(tag, "aria-activedescendant") &&
      !isInteractive(tag) &&
      said(tag, "tabIndex") === undefined,
    message: "Add `tabIndex`, or nobody gets to it with the keyboard.",
  },
  "aria-name": {
    when: (tag) => ariaOf(tag).some((name) => !isAria(name)),
    message: "There is no `aria-` attribute of this name.",
  },
  "aria-unseen": {
    when: (tag) =>
      unseenElements.has(elementOf(tag) ?? "") &&
      (ariaOf(tag).length > 0 || says(tag, "role")),
    message: "Nobody meets this element, so say nothing about it.",
  },
  role: {
    when: (tag) => {
      const role = roleOf(tag);
      return typeof role === "string" && !role.split(" ").every(isRole);
    },
    message: "There is no such role.",
  },
  "role-needs": {
    when: (tag) =>
      elementOf(tag) !== undefined &&
      !hasSpread(tag) &&
      ownRoleOf(tag) !== roleOf(tag) &&
      !hasStateItself(tag) &&
      (neededByRole[String(roleOf(tag))] ?? []).some(
        (name) => said(tag, name) === undefined,
      ),
    message: "This role needs its state too, such as `aria-checked`.",
  },
  "role-takes": {
    when: (tag) => {
      const role = said(tag, "role") ?? ownRoleOf(tag);
      if (typeof role !== "string" || !isRole(role)) return false;
      return ariaOf(tag).some(
        (name) => said(tag, name) !== undefined && !isAriaOf(name, role),
      );
    },
    message: "This role doesn't have one of these `aria-` attributes.",
  },
  "role-again": {
    when: (tag) =>
      elementOf(tag) !== "nav" &&
      typeof roleOf(tag) === "string" &&
      roleOf(tag) === ownRoleOf(tag),
    message: "It has this role by itself.",
  },
  "role-change": {
    when: changesKind,
    message: "Use an element that is this by itself.",
  },
  autocomplete: {
    of: "'input'",
    when: (tag) => {
      const value = said(tag, "autoComplete");
      return typeof value === "string" && !isFilledWith(value);
    },
    message: "Browsers fill in nothing by this name.",
  },
  "press-keys": {
    when: (tag) =>
      elementOf(tag) !== undefined &&
      listens(tag, ["onClick"]) &&
      !listens(tag, typing) &&
      !isForLooks(tag) &&
      !isInteractive(tag),
    message: "Listen to the keyboard as well, or use a button.",
  },
  "press-role": {
    when: pressedWithoutRole,
    message: "Use a button, or say with a `role` what it is.",
  },
  "press-plain": {
    when: pressedThoughPlain,
    message: "This element is there to be read: put a button in it.",
  },
  "press-focus": {
    when: (tag) =>
      elementOf(tag) !== undefined &&
      listens(tag, [...pressing, ...typing]) &&
      said(tag, "disabled") === undefined &&
      !isForLooks(tag) &&
      !isInteractive(tag) &&
      !isPlain(tag) &&
      hasInteractiveRole(tag) &&
      !hasPlainRole(tag) &&
      said(tag, "tabIndex") === undefined,
    message: "Add `tabIndex`, or nobody gets to it with the keyboard.",
  },
  "hover-focus": {
    when: (tag) =>
      elementOf(tag) !== undefined &&
      ((listens(tag, ["onMouseOver"]) && !listens(tag, ["onFocus"])) ||
        (listens(tag, ["onMouseOut"]) && !listens(tag, ["onBlur"]))),
    message: "Do the same for `onFocus` and `onBlur`.",
  },
  "plain-tabindex": {
    on: "tabIndex",
    when: (tag) =>
      elementOf(tag) !== undefined &&
      Number(said(tag, "tabIndex") === Computed ? -1 : said(tag, "tabIndex")) >=
        0 &&
      !isInteractive(tag) &&
      !hasInteractiveRole(tag) &&
      !isComputed(tag, "role") &&
      roleOf(tag) !== "tabpanel",
    message: "The keyboard stops here for nothing: leave out `tabIndex`.",
  },
  "tabindex-order": {
    when: (tag) => {
      const at = said(tag, "tabIndex");
      return at !== Computed && Number(at) > 0;
    },
    message: "Use 0, and put it where it belongs in the page.",
  },
  language: {
    of: "'html'",
    when: (tag) => !says(tag, "lang"),
    message: "Say in `lang` which language it is.",
  },
  "frame-title": {
    of: "'iframe'",
    when: (tag) => !says(tag, "title") && !hasSpread(tag),
    message: "Say in `title` what is in it.",
  },
  label: {
    of: "'label'",
    when: labelsNothing,
    message: "Give the label words, and the field that it is for.",
  },
  captions: {
    of: "/^(audio|video)$/",
    when: (tag) => said(tag, "muted") !== true && !hasCaptions(tag),
    message: 'Add `<track kind="captions">`.',
  },
  "access-key": {
    when: (tag) => says(tag, "accessKey"),
    message: "It gets in the way of the keys of a screen reader.",
  },
  autofocus: {
    when: (tag) => says(tag, "autoFocus") && said(tag, "autoFocus") !== false,
    message: "It takes who hears the page past its start.",
  },
  moving: {
    of: "/^(marquee|blink)$/",
    when: () => true,
    message: "Nobody can read what moves.",
  },
  scope: {
    when: (tag) => says(tag, "scope") && (elementOf(tag) ?? "th") !== "th",
    message: "Only a `<th>` has a scope.",
  },
} satisfies Record<string, Wrong>;

const refusal = ({ of, on, when, message }: Wrong): Refused => {
  const tag = of ? `JSXOpeningElement[name.name=${of}]` : "JSXOpeningElement";
  return on
    ? {
        at: `${tag} > JSXAttribute[name.name='${on}']`,
        when: (node) => when(partOf(node, "parent") ?? node),
        message,
      }
    : { at: tag, when: (node) => when(node), message };
};

export const a11yRules: Record<string, Rule.RuleModule> = Object.fromEntries(
  Object.entries(a11y).map(([name, wrong]) => [name, refusing(refusal(wrong))]),
);
