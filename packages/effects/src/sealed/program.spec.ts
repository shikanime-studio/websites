import { transform } from "@babel/standalone";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { effectExamples } from "../examples";
import { listedPlugins } from "../listed";
import { interpret } from "./interpret";
import { programOf } from "./program";
import { isRecord } from "./refused";

/**
 * All of Babel is far too large for the page, but it knows how to take the types
 * out of a file. So what `programOf` makes is held against what it makes.
 */
function babelProgramOf(source: string) {
  const { ast } = transform(source, {
    filename: "effect.ts",
    presets: ["typescript"],
    ast: true,
    code: false,
  });
  if (!ast) throw new Error("no tree");
  return ast.program;
}

const Places = new Set([
  ...["start", "end", "loc", "extra", "range", "interpreter"],
  ...["leadingComments", "innerComments", "trailingComments"],
  // Said of names that types were about.
  ...["optional", "definite", "importKind", "exportKind"],
]);

/** A tree without places, and without what is not there. */
function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shapeOf);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, one]) => !Places.has(key) && one != null && one !== false)
      .map(([key, one]) => [key, shapeOf(one)]),
  );
}

/* eslint-disable no-template-curly-in-string -- It is a type. */
const type = fc.constantFrom(
  ...["number", "string[]", "Kept", "Map<string, Kept>", "typeof a"],
  ...["{ readonly b?: number }", "(a: number) => a is 3", "`x${number}`"],
  ...["import('fade').Slider", "[a: 1, ...b: 2[]]", "keyof Kept"],
);
/* eslint-enable no-template-curly-in-string */
/** Those of imports are never the name of something else too. */
const name = fc.constantFrom(
  ...["a", "b", "c", "std", "Kept", "all", "other", "another"],
);

const { expression } = fc.letrec<{ expression: string; list: string }>(
  (tie) => ({
    expression: fc.oneof(
      { maxDepth: 5, withCrossShrink: true },
      name,
      fc.nat().map(String),
      fc.tuple(tie("expression"), type).map(([a, t]) => `(${a} as ${t})`),
      fc.tuple(tie("expression"), type).map(([a, t]) => `(<${t}>${a})`),
      tie("expression").map((a) => `({ Kept: ${a} } as const).Kept`),
      fc
        .tuple(tie("expression"), type)
        .map(([a, t]) => `(${a} satisfies ${t})`),
      tie("expression").map((a) => `(${a})!.b!`),
      fc
        .tuple(name, type, tie("list"))
        .map(([f, t, all]) => `${f}<${t}>(${all})`),
      fc
        .tuple(type, type, tie("expression"))
        .map(
          ([t, u, a]) =>
            `(<T,>(a: ${t}, { b }: ${u}, ...c: T[]): ${u} => ${a})`,
        ),
      fc
        .tuple(type, tie("expression"))
        .map(
          ([t, a]) =>
            `(function (this: ${t}, b?: ${t}): void { "use gpu"; const c: ${t} = ${a}; return c; })`,
        ),
      tie("list").map((all) => `[, ${all}]`),
    ),
    list: fc
      .array(tie("expression"), { maxLength: 3 })
      .map((all) => all.join(", ")),
  }),
);

const statement = fc.oneof(
  expression.map((a) => `(${a});`),
  fc.tuple(type, expression).map(([t, a]) => `{ let c!: ${t}; c = ${a}; }`),
  fc
    .tuple(type, expression)
    .map(([t, a]) => `for (const c of ${a} as ${t}) { c; }`),
  type.map((t) => `interface I<T = ${t}> extends Kept { a(b: ${t}): T }`),
  type.map((t) => `export type { Kept as T${t.length} } from "elsewhere";`),
  type.map((t) => `{ type T = ${t}; }`),
  type.map((t) => `{ declare const only: ${t}; }`),
  fc
    .tuple(type, expression)
    .map(
      ([t, a]) =>
        `{ function f(a: ${t}): void; function f(a: ${t}) { return ${a}; } }`,
    ),
);

const file = fc
  .tuple(
    fc.subarray([
      `import { std, type Slider } from "fade";`,
      `import type { Kept } from "elsewhere";`,
      `import * as all from "fade";`,
      `import other, { another } from "elsewhere";`,
      `import "fade";`,
    ]),
    fc.array(statement, { maxLength: 6 }),
    expression,
  )
  .map(([imports, statements, last]) =>
    [...imports, ...statements, `export default [${last}];`].join("\n"),
  );

/** Members of an enum. Each can use those before it. */
const members = fc
  .array(
    fc.record({
      kind: fc.constantFrom("next", "number", "text", "earlier", "own"),
      number: fc.integer({ min: -50, max: 50 }),
    }),
    { minLength: 1, maxLength: 6 },
  )
  .map((all) =>
    all
      .map(({ kind, number }, index) => {
        const { kind: before = "text" } = all[index - 1] ?? {};
        const values = {
          // Only a number has one that follows it.
          next: index > 0 && before === "text" ? " = 7" : "",
          number: ` = ${number}`,
          text: ` = "text ${number}"`,
          earlier: index > 0 ? ` = M0 === M0 ? ${number} : 0` : "",
          own: index > 0 ? ` = E.M0 === M0 ? 1 << 3 : 0` : "",
        };
        return `M${index}${values[kind]}`;
      })
      .join(", "),
  );

const exportedBy = (program: ReturnType<typeof programOf>) =>
  interpret(program, { modules: new Map() }).exported;

function errorOf(read: () => unknown) {
  try {
    read();
  } catch (error) {
    if (isRecord(error) && isRecord(error.loc) && error instanceof Error) {
      const { line, column } = error.loc;
      const [first = ""] = error.message.split("\n");
      // Syntax that is not JavaScript yet, which each says in its own words.
      if (/experimental syntax/.test(first)) return { line, column };
      return { message: first.replace(/^\S*effect\.ts: /, ""), line, column };
    }
    throw error;
  }
  return undefined;
}

const sources = [
  ...Object.values(effectExamples),
  ...listedPlugins.flatMap((one) =>
    one._tag === "effect" ? [one.source] : [],
  ),
];

describe("programOf", () => {
  it("leaves what Babel leaves without the types", async () => {
    await fc.assert(
      fc.property(file, (source) => {
        expect(shapeOf(programOf(source))).toEqual(
          shapeOf(babelProgramOf(source)),
        );
      }),
      { numRuns: 300 },
    );
  });

  it("reads every effect there is as Babel does", () => {
    for (const source of sources) {
      expect(shapeOf(programOf(source))).toEqual(
        shapeOf(babelProgramOf(source)),
      );
    }
  });

  it("gives enums the values that Babel gives them", async () => {
    await fc.assert(
      fc.property(members, fc.boolean(), (members, isConst) => {
        const source = `${isConst ? "const " : ""}enum E { ${members} }
          export default Object.entries(E);`;
        expect(exportedBy(programOf(source))).toEqual(
          exportedBy(babelProgramOf(source)),
        );
      }),
    );
  });

  it("finds the same mistakes in the same places", async () => {
    const broken = fc
      .tuple(fc.constantFrom(...sources), fc.nat(), fc.nat({ max: 12 }))
      .map(([source, at, length]) => {
        const from = at % source.length;
        return source.slice(0, from) + source.slice(from + length);
      });
    await fc.assert(
      fc.property(broken, (source) => {
        expect(errorOf(() => programOf(source))).toEqual(
          errorOf(() => babelProgramOf(source)),
        );
      }),
      { numRuns: 1000 },
    );
  });
});
