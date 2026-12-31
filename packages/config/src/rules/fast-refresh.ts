import type { Rule } from "eslint";
import type { Part } from "./tree";
import { isFunction, nameOf, partOf, partsOf, wordOf } from "./tree";

/** What a file has at its top, and what React can do with it. */
type Kind = "component" | "constant" | "other";
interface Found {
  readonly part: Part;
  readonly kind: Kind;
  readonly isExported: boolean;
}

const capital = /^[A-Z]\w*$/;
const wrapping = /^(?:memo|forwardRef|lazy)$/;
const constants: ReadonlySet<string> = new Set([
  "Literal",
  "UnaryExpression",
  "TemplateLiteral",
  "BinaryExpression",
]);

/** `a satisfies B` is `a`. */
const bare = (part: Part | undefined) =>
  part?.type.startsWith("TS") ? partOf(part, "expression") : part;

const isComponent = (value: Part | undefined) =>
  isFunction(value) ||
  (value?.type === "CallExpression" &&
    wrapping.test(nameOf(partOf(value, "callee")) ?? ""));

function kindOf(name: string, value: Part | undefined): Kind {
  if (value && constants.has(value.type)) return "constant";
  if (!capital.test(name)) return "other";
  return isComponent(value) ? "component" : "other";
}

/** What a declaration makes, one for each of its names. */
function madeBy(declaration: Part, isExported: boolean): Found[] {
  if (declaration.type === "VariableDeclaration")
    return partsOf(declaration, "declarations").map((part) => {
      const name = wordOf(partOf(part, "id"), "name") ?? "";
      const kind = kindOf(name, bare(partOf(part, "init")));
      return { part, kind, isExported };
    });
  if (declaration.type === "TSDeclareFunction") return [];
  const name = wordOf(partOf(declaration, "id"), "name") ?? "";
  return [{ part: declaration, kind: kindOf(name, declaration), isExported }];
}

const declares = /^(?:Variable|Function)Declaration$/;
const isType = (part: Part) => wordOf(part, "exportKind") === "type";

function foundIn(statement: Part): Found[] {
  if (isType(statement)) return [];
  if (statement.type === "ExportAllDeclaration")
    return [{ part: statement, kind: "other", isExported: true }];
  const declaration = bare(partOf(statement, "declaration"));
  if (declaration) return madeBy(declaration, true);
  if (statement.type === "ExportNamedDeclaration")
    return partsOf(statement, "specifiers").map((part) => {
      const name = nameOf(partOf(part, "exported")) ?? "";
      const kind = capital.test(name) ? "component" : "other";
      return { part, kind, isExported: true };
    });
  return declares.test(statement.type) ? madeBy(statement, false) : [];
}

const scanned = /\.[jt]sx$/;
const tests = /\.(?:spec|test)\./;

/**
 * A page keeps its state while someone writes on it, if a file with a component
 * exports nothing but components and plain values.
 */
export const fastRefresh: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      mixed:
        "Put it in a file of its own: next to a component it makes the page start anew at each change.",
      alone: "Put this component in a file of its own, and export it.",
    },
  },
  create: (context) => ({
    Program({ body }) {
      const { filename } = context;
      if (!scanned.test(filename) || tests.test(filename)) return;
      const found = body.flatMap(foundIn);
      const exported = found.filter((one) => one.isExported);
      const hasComponent = exported.some((one) => one.kind === "component");
      const refused = hasComponent
        ? exported.filter(({ kind }) => kind === "other")
        : found.filter((one) => !one.isExported && one.kind === "component");
      for (const { part } of refused)
        context.report({
          loc: part.loc ?? { line: 1, column: 0 },
          messageId: hasComponent ? "mixed" : "alone",
        });
    },
  }),
};
