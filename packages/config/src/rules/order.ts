import type { Rule, SourceCode } from "eslint";

type Statement = SourceCode["ast"]["body"][number];
type Of<Type> = Extract<Statement, { type: Type }>;
type Import = Of<"ImportDeclaration"> & { importKind?: string };
type Reexport = Of<"ExportAllDeclaration" | "ExportNamedDeclaration">;
type Named =
  | Import["specifiers"][number]
  | Of<"ExportNamedDeclaration">["specifiers"][number];
type Placed = Import | Reexport | Named;

/** By letters without their case, and `a2` before `a10`. */
const { compare } = new Intl.Collator("en-US", {
  numeric: true,
  sensitivity: "base",
});

const relative = /^\.\.?(?:\/|$)/;
const internal = /^(?:#|[~@]\/)/;

/** Where an import stands: types first, then what is further away first. */
export function placeOf(from: string, isType: boolean): number {
  const isOurs = relative.test(from) || internal.test(from);
  if (isType) return isOurs ? 1 : 0;
  if (from.startsWith("node:")) return 2;
  if (!isOurs) return 3;
  return internal.test(from) ? 4 : 5;
}

const sourceOf = ({ source }: Import | Reexport) => String(source?.value);
const placed = (node: Import) =>
  placeOf(sourceOf(node), node.importKind === "type");

const byImport = (a: Import, b: Import) =>
  placed(a) - placed(b) || compare(sourceOf(a), sourceOf(b));
const bySource = (a: Reexport, b: Reexport) =>
  compare(sourceOf(a), sourceOf(b));

/** An import for what it does runs in its turn, so nothing moves past it. */
const isMovable = (node: Statement): node is Import =>
  node.type === "ImportDeclaration" && node.specifiers.length > 0;
const isReexport = (node: Statement): node is Reexport =>
  node.type === "ExportAllDeclaration" ||
  (node.type === "ExportNamedDeclaration" && Boolean(node.source));

/** The runs of neighbors that are of one kind. */
function runsOf<All, One extends All>(
  all: readonly All[],
  isOne: (node: All) => node is One,
): One[][] {
  const runs: One[][] = [[]];
  for (const node of all)
    if (isOne(node)) runs.at(-1)?.push(node);
    else runs.push([]);
  return runs;
}

/** Refuses a list that is not in order, and puts it in order when asked to. */
function inOrder<One extends Placed>(
  context: Rule.RuleContext,
  list: readonly One[],
  by: (a: One, b: One) => number,
) {
  const late = list.find((one, at) => {
    const before = list[at - 1];
    return before && by(before, one) > 0;
  });
  if (!late) return;
  const { sourceCode } = context;
  const textOf = (one: One) => sourceCode.getText(one);
  const [start = 0, end = 0] = [list[0]?.range?.[0], list.at(-1)?.range?.[1]];
  const hasComment = sourceCode
    .getAllComments()
    .some(({ range }) => range && range[0] > start && range[1] < end);
  const sorted = [...list].sort(by);
  context.report({
    node: late,
    messageId: "order",
    // What a comment is about is for a person to say.
    fix: hasComment
      ? null
      : (fixer) =>
          list.flatMap((one, at) => {
            const next = sorted[at];
            return one.range && next
              ? [fixer.replaceTextRange(one.range, textOf(next))]
              : [];
          }),
  });
}

const nameOf = (node: object) =>
  "name" in node
    ? String(node.name)
    : "value" in node
      ? String(node.value)
      : "";

const ordering = (
  create: (context: Rule.RuleContext) => Rule.RuleListener,
): Rule.RuleModule => ({
  meta: {
    type: "suggestion",
    fixable: "code",
    schema: [],
    messages: { order: "Not in order. `pnpm lint:fix` puts it in order." },
  },
  create,
});

export const orderRules = {
  imports: ordering((context) => ({
    Program({ body }) {
      for (const run of runsOf(body, isMovable))
        inOrder(context, run, byImport);
    },
  })),
  exports: ordering((context) => ({
    Program({ body }) {
      for (const run of runsOf(body, isReexport))
        inOrder(context, run, bySource);
    },
  })),
  names: ordering((context) => ({
    ImportDeclaration({ specifiers }) {
      const named = specifiers.filter(({ type }) => type === "ImportSpecifier");
      inOrder(context, named, (a, b) => compare(a.local.name, b.local.name));
    },
    ExportNamedDeclaration({ specifiers }) {
      inOrder(context, specifiers, (a, b) =>
        compare(nameOf(a.exported), nameOf(b.exported)),
      );
    },
  })),
} satisfies Record<string, Rule.RuleModule>;
