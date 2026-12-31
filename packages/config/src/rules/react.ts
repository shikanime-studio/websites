import type { Rule } from "eslint";
import type { Refused } from "./refused";
import type { Part } from "./tree";
import { fastRefresh } from "./fast-refresh";
import { refusing } from "./refused";
import {
  around,
  isForEach,
  isFunction,
  nameOf,
  partOf,
  partsOf,
  wordOf,
} from "./tree";

type When = NonNullable<Refused["when"]>;

const attribute = (name: string) => `JSXAttribute[name.name='${name}']`;
const called = (name: string) =>
  `CallExpression:matches([callee.name=${name}], [callee.property.name=${name}])`;
/** Something imported from React under its own name. */
const fromReact = (name: string) =>
  `ImportDeclaration[source.value=/^react(-dom)?(\\u002f|$)/] > ImportSpecifier[imported.name=${name}]`;

/** What stands between an element and the function or list that gives it. */
const passing: ReadonlySet<string> = new Set([
  "ConditionalExpression",
  "LogicalExpression",
  "BlockStatement",
  "ReturnStatement",
  "IfStatement",
]);

const hasKey = (element: object) =>
  partsOf(partOf(element, "openingElement"), "attributes").some(
    (one) => wordOf(partOf(one, "name"), "name") === "key",
  );

/** An element of a list without a key: React then can't tell them apart. */
const isWithoutKey: When = (node) => {
  if (hasKey(node)) return false;
  for (const outer of around(node))
    if (!passing.has(outer.type))
      return outer.type === "ArrayExpression" || isForEach(outer);
  return false;
};

/** Ways to turn a place in a list into a text, which it stays. */
const writing: ReadonlySet<string> = new Set([
  "JSXExpressionContainer",
  "TemplateLiteral",
  "BinaryExpression",
  "MemberExpression",
  "CallExpression",
]);
const text = /^(?:String|toString)$/;
const turnsToText = (part: Part) =>
  part.type !== "CallExpression" ||
  text.test(nameOf(partOf(part, "callee")) ?? "");

/** Whether something is the place that `map` and the like give. */
function isPlace(part: Part, name: string | undefined) {
  if (!isForEach(part)) return false;
  return wordOf(partsOf(part, "params")[1], "name") === name;
}

const isPlaceAsKey: When = (node) => {
  const outer = [...around(node)];
  const key = outer.findIndex(({ type }) => type === "JSXAttribute");
  const between = outer.slice(0, key);
  const isKept = between.every(
    (part) => writing.has(part.type) && turnsToText(part),
  );
  // `list[at].id` is a name of its own.
  const isLookedUp = between.some(
    (part) => partOf(part, "property") && Reflect.get(part, "computed"),
  );
  const name = wordOf(node, "name");
  return isKept && !isLookedUp && outer.some((part) => isPlace(part, name));
};

const capital = /^[A-Z]/;
const hook = /^use[A-Z]/;
const usesHook = /\buse(?:[A-Z]\w*)?\s*[(<]/;
const element = /<[A-Za-z>]/;

/** The name of a function, or of what it is kept in. */
const calledAs = (part: Part | undefined) =>
  wordOf(partOf(part, "id"), "name") ??
  wordOf(partOf(partOf(part, "parent"), "id"), "name") ??
  "";

const isComponentInside: When = (node, text) => {
  if (!capital.test(calledAs(node)) || !element.test(text(node))) return false;
  return [...around(node)].some(
    (outer) =>
      isFunction(outer) &&
      (capital.test(calledAs(outer)) || hook.test(calledAs(outer))),
  );
};

const isHookByNameOnly: When = (node, text) =>
  hook.test(calledAs(node)) && !usesHook.test(text(partOf(node, "body")));

const isUnlikeItsSetter: When = (node) => {
  const [value, setter] = partsOf(partOf(node, "id"), "elements");
  const [name, set] = [wordOf(value, "name"), wordOf(setter, "name")];
  if (!name || !set) return false;
  return set !== `set${name.charAt(0).toUpperCase()}${name.slice(1)}`;
};

/** An effect that starts something, and never ends it. */
const endless =
  (starts: RegExp, ends: RegExp): When =>
  (node, text) => {
    const [effect] = partsOf(node, "arguments");
    const code = effect ? text(effect) : "";
    return starts.test(code) && !ends.test(code);
  };
const effects = called("/^use(Layout|Insertion)?Effect$/");

const voids =
  "/^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/";

/** What React has a newer way for, or what it can't follow. */
export const react = {
  class: {
    at: "ClassDeclaration:matches([superClass.name=/^(Pure)?Component$/], [superClass.property.name=/^(Pure)?Component$/])",
    message: "Write a function.",
  },
  key: {
    at: ["JSXElement", "JSXFragment"],
    when: isWithoutKey,
    message: "Give it a `key`, by which React tells it from the others.",
  },
  "index-key": {
    at: `${attribute("key")} Identifier`,
    when: isPlaceAsKey,
    message: "Take the key from what is shown: its place changes.",
  },
  "key-first": {
    at: `JSXSpreadAttribute ~ ${attribute("key")}`,
    message: "Put `key` before what is spread.",
  },
  "component-inside": {
    at: ":function",
    when: isComponentInside,
    message:
      "Put this component outside: here it is another one each time, and forgets its state.",
  },
  "lazy-inside": {
    at: `:function ${called("'lazy'")}`,
    message: "Call `lazy` at the top of the module.",
  },
  "comment-text": {
    at: "JSXText[value=/^\\s*(\\u002f\\u002f|\\u002f\\*)/]",
    message: "This is shown as text. Write a comment in braces.",
  },
  older: {
    at: [
      fromReact(
        "/^(forwardRef|useContext|createRef|cloneElement|Children|Component|PureComponent)$/",
      ),
      fromReact(
        "/^(findDOMNode|flushSync|hydrate|render|unmountComponentAtNode|useFormState)$/",
      ),
      "MemberExpression[object.name=/^(React|ReactDOM)$/][property.name=/^(forwardRef|useContext|createRef|cloneElement|Children|findDOMNode|hydrate|render)$/]",
    ],
    message:
      "React has a newer way: `ref` as a prop, `use`, `useRef`, `useActionState`, or children by name.",
  },
  provider: {
    at: "JSXOpeningElement[name.property.name='Provider'][name.object.name=/Context$/]",
    message: "Write `<SomeContext value={…}>`.",
  },
  "default-props": {
    at: "AssignmentExpression > MemberExpression.left[object.name=/^[A-Z]/][property.name=/^(defaultProps|propTypes)$/]",
    message: "Give the prop a default where it is taken, and a type.",
  },
  "text-ref": {
    at: `${attribute("ref")} > Literal`,
    message: "Use `useRef`.",
  },
  "import-all": {
    at: "ImportDeclaration[source.value='react'] > ImportDefaultSpecifier",
    message: 'Write `import * as React from "react"`, or only what is used.',
  },
  "hook-name": {
    at: ":function",
    when: isHookByNameOnly,
    message: "It uses no hook, so call it something else.",
  },
  "lazy-state": {
    at: `${called("'useState'")} > :matches(NewExpression, CallExpression:not([callee.name=/^use/])).arguments:first-child`,
    message: "Give `useState` a function: this runs at every render.",
  },
  "setter-name": {
    at: `VariableDeclarator[id.type='ArrayPattern']:has(> ${called("'useState'")}.init)`,
    when: isUnlikeItsSetter,
    message: "Call them `[name, setName]`.",
  },
  "context-name": {
    at: `VariableDeclarator[id.name!=/Context$/]:has(> ${called("'createContext'")}.init)`,
    message: "Its name ends in `Context`.",
  },
  "ref-name": {
    at: `VariableDeclarator[id.type='Identifier'][id.name!=/([rR]ef|Reference)$/]:has(> ${called("'useRef'")}.init)`,
    message: "Its name ends in `Ref`.",
  },
  html: {
    at: attribute("dangerouslySetInnerHTML"),
    message: "Say in a comment why this can't bring a script.",
  },
  "script-address": {
    at: "JSXAttribute Literal[value=/^\\s*javascript:/i]",
    message: "Use `onClick`.",
  },
  sandbox: {
    at: `${attribute("sandbox")} > Literal[value=/allow-scripts.*allow-same-origin|allow-same-origin.*allow-scripts/]`,
    message: "With both of these the page inside can leave its sandbox.",
  },
  "empty-element": {
    at: `JSXElement[openingElement.name.name=${voids}][children.length>0]`,
    message: "This element holds nothing.",
  },
  "left-listener": {
    at: effects,
    when: endless(/addEventListener/, /removeEventListener|signal|once: true/),
    message: "Take the listener away again when the effect ends.",
  },
  "left-interval": {
    at: effects,
    when: endless(/\bsetInterval\(/, /\bclearInterval\(/),
    message: "Stop it again when the effect ends.",
  },
  "left-timeout": {
    at: effects,
    when: endless(/\bsetTimeout\(/, /\bclearTimeout\b/),
    message: "Stop it again when the effect ends.",
  },
  "left-observer": {
    at: effects,
    when: endless(/new \w*Observer\(/, /\.disconnect\b/),
    message: "Disconnect it again when the effect ends.",
  },
} satisfies Record<string, Refused>;

export const reactRules: Record<string, Rule.RuleModule> = {
  ...Object.fromEntries(
    Object.entries(react).map(([name, refused]) => [name, refusing(refused)]),
  ),
  "fast-refresh": fastRefresh,
};
