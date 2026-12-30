import type * as t from "@babel/types";
import { parse } from "@babel/parser";

/**
 * The tree of a TypeScript file, without what only TypeScript has: what is left
 * is JavaScript, in the places that it had in the text.
 */

/** Where nodes say something about types. */
const TypeFields = new Set([
  "typeAnnotation",
  "typeParameters",
  "typeArguments",
  "returnType",
]);

/** Where there is something about a node, and no node. */
const NoNodes = new Set(["loc", "extra", "errors"]);

const isNode = (value: unknown): value is t.Node =>
  typeof value === "object" &&
  value !== null &&
  "type" in value &&
  typeof value.type === "string";

/** Calls this with everything in a node that can hold others. */
function eachField(node: t.Node, see: (key: string, value: unknown) => void) {
  for (const [key, value] of Object.entries(node)) {
    if (!NoNodes.has(key)) see(key, value);
  }
}

/** What is there for types only, and does nothing. */
function isErased(node: t.Node): boolean {
  if ("declare" in node && node.declare === true) return true;
  switch (node.type) {
    case "TSInterfaceDeclaration":
    case "TSTypeAliasDeclaration":
    case "TSDeclareFunction":
      return true;
    case "ImportDeclaration":
    case "ImportSpecifier":
      return node.importKind === "type";
    case "ExportSpecifier":
    case "ExportAllDeclaration":
      return node.exportKind === "type";
    case "ExportNamedDeclaration":
      return (
        node.exportKind === "type" ||
        (isNode(node.declaration) && isErased(node.declaration))
      );
    case "ExportDefaultDeclaration":
      return isErased(node.declaration);
    // Says what `this` is, and can't be passed.
    case "Identifier":
      return node.name === "this";
    default:
      return false;
  }
}

/**
 * The names that a node reads or gives a value to, but not those of fields. Whose
 * they are is not looked at, so an import can be kept that has no use.
 */
function namesUsed(node: t.Node, names = new Set<string>()): Set<string> {
  if (node.type === "ImportDeclaration") return names;
  if (node.type === "Identifier") names.add(node.name);
  const isField =
    (node.type === "MemberExpression" ||
      node.type === "OptionalMemberExpression" ||
      node.type === "ObjectProperty" ||
      node.type === "ObjectMethod") &&
    !node.computed;
  eachField(node, (key, value) => {
    if (isField && (key === "property" || key === "key")) return;
    for (const one of Array.isArray(value) ? value : [value]) {
      if (isNode(one)) namesUsed(one, names);
    }
  });
  return names;
}

const nameOfMember = ({ id }: t.TSEnumMember): string =>
  id.type === "Identifier" ? id.name : id.value;

/** An enum as the text of the JavaScript that it stands for. */
function enumText(node: t.TSEnumDeclaration, source: string): string {
  const { name } = node.id;
  const used = new Set(
    node.members.flatMap(({ initializer }) =>
      initializer ? [...namesUsed(initializer)] : [],
    ),
  );
  let next = "0";
  const parts = node.members.map((member) => {
    const key = nameOfMember(member);
    const place = `${name}[${JSON.stringify(key)}]`;
    const { initializer } = member;
    const value = initializer
      ? source.slice(initializer.start ?? 0, initializer.end ?? 0)
      : next;
    next = `${place} + 1`;
    const isText =
      initializer?.type === "StringLiteral" ||
      initializer?.type === "TemplateLiteral";
    return [
      `${place} = (${value}\n);`,
      // Numbers lead back to their names.
      isText ? "" : `${name}[${place}] = ${JSON.stringify(key)};`,
      // Later members can use the name alone.
      used.has(key) ? `const ${key} = ${place};` : "",
    ].join("");
  });
  return `var ${name} = ((${name}) => {${parts.join("")}return ${name};})(${name} || {});`;
}

/** The nodes that take the place of this one. */
function plain(node: t.Node, source: string): readonly t.Node[] {
  if (isErased(node)) return [];
  switch (node.type) {
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSNonNullExpression":
    case "TSTypeAssertion":
    case "TSInstantiationExpression":
      return plain(node.expression, source);
    case "TSEnumDeclaration":
      return treeOf(enumText(node, source), node.loc?.start.line).body;
    default:
      strip(node, source);
      return [node];
  }
}

function strip(node: t.Node, source: string): void {
  eachField(node, (key, value) => {
    if (TypeFields.has(key)) {
      Reflect.deleteProperty(node, key);
    } else if (Array.isArray(value)) {
      const all: readonly unknown[] = value;
      Reflect.set(
        node,
        key,
        // A list can have holes, as in `[, second]`.
        all.flatMap((one): readonly unknown[] =>
          isNode(one) ? plain(one, source) : [one],
        ),
      );
    } else if (isNode(value)) {
      Reflect.set(node, key, plain(value, source)[0]);
    }
  });
}

/** Imports that nothing uses any more were there for their types. */
function dropImports(program: t.Program): void {
  const used = namesUsed(program);
  program.body = program.body.filter((node) => {
    if (node.type !== "ImportDeclaration") return true;
    if (node.specifiers.length === 0) return true;
    node.specifiers = node.specifiers.filter(({ local }) =>
      used.has(local.name),
    );
    return node.specifiers.length > 0;
  });
}

function treeOf(source: string, startLine = 1): t.Program {
  const { program } = parse(source, {
    attachComment: false,
    plugins: ["typescript"],
    sourceType: "module",
    startLine,
  });
  strip(program, source);
  return program;
}

export function programOf(source: string): t.Program {
  const program = treeOf(source);
  dropImports(program);
  return program;
}
