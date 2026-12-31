import type { Rule } from "eslint";
import type { Refused } from "./refused";
import { isBuiltin } from "node:module";
import { refusing } from "./refused";

const call = (name: string) => `CallExpression[callee.property.name='${name}']`;

/** Where only whether there is something counts, not what it is. */
const asked = (found: string) => [
  `:matches(IfStatement, ConditionalExpression, WhileStatement) > ${found}.test`,
  `UnaryExpression[operator='!'] > ${found}`,
];

const now = "NewExpression[callee.name='Date'][arguments.length=0]";
const position = "[left.callee.property.name=/^(indexOf|lastIndexOf)$/]";
const minusOne = "[right.operator='-'][right.argument.value=1]";
const newUrl = "ExpressionStatement > NewExpression[callee.name='URL']";
const wrapped = "String|Number|Boolean|Symbol|BigInt";
const timer =
  ":matches([callee.name=/^set(Timeout|Interval)$/], [callee.property.name=/^set(Timeout|Interval)$/])";

/** `list[list.length - 1]`, but not where something is put there. */
const isLast: Refused["when"] = (node, text) =>
  node.type === "MemberExpression" &&
  node.property.type === "BinaryExpression" &&
  node.property.left.type === "MemberExpression" &&
  text(node.object) === text(node.property.left.object) &&
  !(node.parent.type === "AssignmentExpression" && node.parent.left === node);

/** `x != null ? x : y`, and the same the other way round. */
const isOwnDefault: Refused["when"] = (node, text) => {
  if (node.type !== "ConditionalExpression") return false;
  const { test, consequent, alternate } = node;
  if (test.type !== "BinaryExpression") return false;
  return (
    text(test.left) ===
    text(test.operator.startsWith("!") ? consequent : alternate)
  );
};

/** `if (x == null) x = y`. */
const isLateDefault: Refused["when"] = (node, text) => {
  if (node.type !== "IfStatement" || node.alternate) return false;
  const { test, consequent } = node;
  const [only, more] =
    consequent.type === "BlockStatement" ? consequent.body : [consequent];
  return (
    !more &&
    test.type === "BinaryExpression" &&
    only?.type === "ExpressionStatement" &&
    only.expression.type === "AssignmentExpression" &&
    only.expression.operator === "=" &&
    text(only.expression.left) === text(test.left)
  );
};

const isUnmarked: Refused["when"] = (node) =>
  node.type === "ImportDeclaration" &&
  typeof node.source.value === "string" &&
  !node.source.value.startsWith("node:") &&
  isBuiltin(node.source.value);

/** Older ways that the language has a shorter or safer one for by now. */
export const modern = {
  at: {
    at: "MemberExpression[computed=true][property.operator='-'][property.right.value=1][property.left.property.name='length']",
    when: isLast,
    message: "Use `.at(-1)`.",
  },
  "from-map": {
    at: `${call("map")}[callee.object.elements.length=1][callee.object.elements.0.type='SpreadElement']`,
    message: "Use `Array.from(all, each)`, which makes one list, not two.",
  },
  some: {
    at: [
      ...asked(call("find")),
      `BinaryExpression[operator=/^[!=]==?$/][right.name='undefined'] > ${call("find")}.left`,
      "BinaryExpression[left.property.name='length'][left.object.callee.property.name='filter'][right.value=0]",
    ],
    message: "Use `.some`, which only says whether there is one.",
  },
  "date-now": {
    at: [
      `CallExpression[callee.property.name=/^(getTime|valueOf)$/] > MemberExpression > ${now}`,
      `UnaryExpression[operator=/^[+-]$/] > ${now}`,
      `CallExpression[callee.name='Number'] > ${now}`,
    ],
    message: "Use `Date.now()`.",
  },
  includes: {
    at: [
      `BinaryExpression${position}${minusOne}`,
      `BinaryExpression[operator=/^(>=|<)$/]${position}[right.value=0]`,
    ],
    message: "Use `.includes`.",
  },
  nullish: {
    at: "ConditionalExpression[test.operator=/^[!=]=$/][test.right.raw='null']",
    when: isOwnDefault,
    message: "Use `??`.",
  },
  "nullish-assignment": {
    at: "IfStatement[test.operator='=='][test.right.raw='null']",
    when: isLateDefault,
    message: "Use `??=`.",
  },
  "regex-test": {
    at: [
      ...asked(call("exec")),
      ...asked(`${call("match")}[arguments.0.regex]`),
    ],
    message: "Use `.test`, which only says whether it fits.",
  },
  "static-regex": {
    at: [
      ":function Literal[regex]",
      ":function NewExpression[callee.name='RegExp'][arguments.length=1][arguments.0.type='Literal']",
    ],
    message: "Put it at the top of the module, so that it is made once.",
  },
  "timer-args": {
    at: [
      `CallExpression${timer}[arguments.length>1] > ArrowFunctionExpression.arguments:first-child[params.length=0][body.callee.type='Identifier'][body.arguments.length=0]`,
      `CallExpression${timer} > ${call("bind")}[arguments.0.raw='null']`,
    ],
    message: "Give the timer the function itself.",
  },
  "can-parse": {
    at: `TryStatement > BlockStatement.block > ${newUrl}`,
    message: "Use `URL.canParse`.",
  },
  "said-error": {
    at: ":matches(NewExpression, CallExpression)[callee.name=/^(Error|EvalError|RangeError|ReferenceError|SyntaxError|TypeError|URIError)$/][arguments.length=0]",
    message: "Say in the error what went wrong.",
  },
  "with-new": {
    at: "CallExpression[callee.name=/^(Object|Array|Date|Function|RegExp|Error|Map|Set|WeakMap|WeakSet|Promise)$/]",
    message: "Write `new` in front.",
  },
  "new-list": {
    at: "NewExpression[callee.name='Array']",
    message: "Use `Array.from({ length })`: this one has holes.",
  },
  "new-buffer": {
    at: "NewExpression[callee.name='Buffer']",
    message: "Use `Buffer.from` or `Buffer.alloc`.",
  },
  "own-kind": {
    at: `BinaryExpression[operator='instanceof'][right.name=/^(${wrapped}|Array|Function)$/]`,
    message: "Use `typeof`, or `Array.isArray`.",
  },
  "text-content": {
    at: "MemberExpression[property.name='innerText']",
    message: "Use `textContent`, which needs no layout.",
  },
  "node-module": {
    at: "ImportDeclaration",
    when: isUnmarked,
    message: "Write `node:` in front.",
  },
  "number-functions": {
    at: [
      "CallExpression[callee.name=/^(isNaN|isFinite|parseInt|parseFloat)$/]",
      ":not(MemberExpression, Property) > Identifier[name='NaN']",
    ],
    message: "Use the one of `Number`.",
  },
  "starts-ends": {
    at: `${call("test")}[callee.object.regex.pattern=/^(\\^[\\w\\s\\/:;,@#<>=&-]+|[\\w\\s\\/:;,@#<>=&-]+\\$)$/][callee.object.regex.flags='']`,
    message: "Use `.startsWith` or `.endsWith`.",
  },
} satisfies Record<string, Refused>;

export const modernRules: Record<string, Rule.RuleModule> = Object.fromEntries(
  Object.entries(modern).map(([name, refused]) => [name, refusing(refused)]),
);
