import { transform } from "@babel/standalone";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as fade from "../fade";
import { interpret } from "./interpret";
import { Globals, isClosed, isFunction, readFrom } from "./reach";
import { Refused } from "./refused";

const Modules = new Map([["fade", { ...fade }]]);

function run(source: string): unknown {
  const { ast } = transform(source, {
    filename: "effect.ts",
    presets: ["typescript"],
    ast: true,
    code: false,
  });
  if (!ast) throw new Error("no tree");
  return interpret(ast.program, { modules: Modules }).exported;
}

/** What an expression gives, also when nothing else uses it. */
const valueOf = (expression: string) => run(`export default (${expression});`);

function problemOf(source: string) {
  try {
    run(source);
  } catch (error) {
    if (error instanceof Refused) return error.problem;
    throw error;
  }
  return undefined;
}

/** A piece of code, and what JavaScript itself makes of the same. */
interface Written {
  readonly text: string;
  readonly value: number;
}

/** `xyz` and its kind, of which each gives a new vector with the same. */
const Swizzle = /^[abgrw-z]{1,4}$/;

const Operators: Readonly<Record<string, (a: number, b: number) => number>> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => a % b,
  "&": (a, b) => a & b,
  "|": (a, b) => a | b,
  "^": (a, b) => a ^ b,
  "<<": (a, b) => a << b,
  ">>": (a, b) => a >> b,
  ">>>": (a, b) => a >>> b,
  "<": (a, b) => (a < b ? 1 : 0),
  "<=": (a, b) => (a <= b ? 1 : 0),
  ">": (a, b) => (a > b ? 1 : 0),
  ">=": (a, b) => (a >= b ? 1 : 0),
  "===": (a, b) => (a === b ? 1 : 0),
  "!==": (a, b) => (a !== b ? 1 : 0),
};

const { sum } = fc.letrec<{ sum: Written; leaf: Written; pair: Written }>(
  (tie) => ({
    sum: fc.oneof({ maxDepth: 5 }, tie("leaf"), tie("pair")),
    leaf: fc
      .integer({ min: -1000, max: 1000 })
      .map((value) => ({ text: `(${value / 8})`, value: value / 8 })),
    pair: fc
      .record({
        operator: fc.constantFrom(...Object.keys(Operators)),
        a: tie("sum"),
        b: tie("sum"),
      })
      .map(({ operator, a, b }) => ({
        text: `Number(${a.text} ${operator} ${b.text})`,
        value: Operators[operator]!(a.value, b.value),
      })),
  }),
);

const numbers = fc.array(fc.integer({ min: -100, max: 100 }), {
  maxLength: 20,
});

describe("interpret", () => {
  it("calculates what JavaScript does", async () => {
    await fc.assert(
      fc.property(sum, ({ text, value }) => {
        expect(valueOf(text)).toBe(value);
      }),
    );
  });

  it("gives back every value that is written down", async () => {
    const name = fc.string().filter((one) => !isClosed(one));
    const value = fc.letrec((tie) => ({
      any: fc.oneof(
        { maxDepth: 4 },
        fc.string(),
        fc.integer(),
        fc.boolean(),
        fc.constant(null),
        fc.array(tie("any"), { maxLength: 4 }),
        fc.dictionary(name, tie("any"), { maxKeys: 4, noNullPrototype: true }),
      ),
    })).any;
    await fc.assert(
      fc.property(value, (one) => {
        expect(valueOf(JSON.stringify(one))).toEqual(one);
      }),
    );
  });

  it("counts the same in every kind of loop", async () => {
    await fc.assert(
      fc.property(numbers, (list) => {
        const total = list.reduce((all, one) => all + one, 0);
        const all = `const list = ${JSON.stringify(list)}; let all = 0;`;
        const ways = [
          `for (const one of list) all += one;`,
          `for (const at in list) all += list[at];`,
          `for (let at = 0; at < list.length; at++) all += list[at];`,
          `let at = 0; while (at < list.length) { all += list[at]; at += 1; }`,
          `let at = 0; while (true) { if (at === list.length) break; all += list[at++]; }`,
          `let at = 0; do { all += list[at] ?? 0; } while (++at < list.length);`,
          `list.forEach((one) => { all += one; });`,
          `all = list.reduce((sum, one) => sum + one, 0);`,
          `const add = ([one, ...rest]) => one === undefined ? 0 : one + add(rest); all = add(list);`,
          `for (const one of list) { if (one === 0) continue; all += one; }`,
          `all = (() => { try { return list.reduce((a, b) => a + b); } catch { return 0; } })();`,
        ];
        for (const way of ways) {
          expect(run(`${all} ${way} export default all;`)).toBe(total);
        }
      }),
      { numRuns: 25 },
    );
  });

  it("takes the way through a switch that JavaScript takes", async () => {
    const way = (value: number) => {
      const taken: string[] = [];
      switch (value) {
        case 0:
          taken.push("a");
        // eslint-disable-next-line no-fallthrough -- That is one of the ways.
        case 1:
          taken.push("b");
          break;
        case 2:
          return [...taken, "c"];
        default:
          taken.push("d");
      }
      return taken;
    };
    await fc.assert(
      fc.property(fc.nat({ max: 4 }), (value) => {
        const source = `const taken = [];
          switch (${value}) {
            case 0: taken.push("a");
            case 1: taken.push("b"); break;
            case 2: taken.push("c"); break;
            default: taken.push("d");
          }
          export default taken;`;
        expect(run(source)).toEqual(way(value));
      }),
      { numRuns: 20 },
    );
  });

  it("keeps a value of its own for each round of a loop", async () => {
    await fc.assert(
      fc.property(fc.nat({ max: 20 }), (rounds) => {
        const source = `const all = [];
          for (let at = 0; at < ${rounds}; at++) all.push(() => at);
          export default all.map((one) => one());`;
        expect(run(source)).toEqual(
          Array.from({ length: rounds }, (_, at) => at),
        );
      }),
      { numRuns: 25 },
    );
  });

  it("takes objects apart and puts them together", async () => {
    await fc.assert(
      fc.property(fc.integer(), fc.integer(), fc.integer(), (a, b, c) => {
        const source = `const { a, b: { c = ${c} }, ...rest } =
            { a: ${a}, b: {}, d: ${b} };
          const it = { a, ...rest, sum() { return a + c; } };
          it.a += 1;
          delete it.d;
          export default [it.a, c, rest.d, it.sum(), it.d, it?.no?.way.out];`;
        expect(run(source)).toEqual([a + 1, c, b, a + c, undefined, undefined]);
      }),
      { numRuns: 25 },
    );
  });

  it("understands what TypeScript makes of an enum", () => {
    expect(run(`enum Size { Small, Large } export default Size.Large;`)).toBe(
      1,
    );
  });

  it("ends code that does not", async () => {
    const endless = fc.constantFrom(
      "while (true) {}",
      "do {} while (true);",
      "for (;;) {}",
      "while (true) { try { while (true) {} } catch {} }",
      "try { while (true) {} } finally { while (true) {} }",
    );
    await fc.assert(
      fc.property(endless, fc.nat({ max: 9 }), (loop, lines) => {
        expect(problemOf(`${"\n".repeat(lines)}${loop}`)?.kind).toBe("slow");
      }),
      { numRuns: 5 },
    );
  }, 60_000);
});

describe("what an effect reaches", () => {
  const holders = [
    "[]",
    "({})",
    '""',
    "0",
    "true",
    "(() => 0)",
    "Math",
    "Object",
    "Array",
    "new Error()",
    "new Map()",
    "[].map",
    '"".replace',
    "d",
    "d.vec3f",
    "d.vec3f(1)",
    "std",
    "std.mix",
    "defineEffect",
  ];
  const withFade = (body: string) =>
    `import { d, defineEffect, std } from "fade";
     export default ${body};
     export const used = [d, defineEffect, std];`;

  it("has no names of its browser", async () => {
    const own = new Set([...Globals.keys()]);
    const name = fc.constantFrom(
      ...Object.getOwnPropertyNames(globalThis).filter((one) => !own.has(one)),
      ...["window", "self", "document", "navigator", "localStorage"],
      ...["indexedDB", "XMLHttpRequest", "importScripts", "postMessage"],
      ...["require", "module", "exports", "arguments"],
    );
    await fc.assert(
      fc.property(name, fc.nat({ max: 9 }), (one, lines) => {
        const before = "\n".repeat(lines);
        for (const use of [one, `(() => { try { ${one}; } catch {} })()`]) {
          const problem = problemOf(`${before}export default ${use};`);
          expect(problem).toMatchObject({ kind: "failed", line: lines + 1 });
          expect(problem?.message).toContain(one);
        }
        expect(run(`export default typeof ${one};`)).toBe("undefined");
      }),
      { numRuns: 200 },
    );
  });

  it("finds no way to Function, however that is written", async () => {
    const ways = fc.constantFrom(
      (from: string, name: string) => `${from}.${name}`,
      (from: string, name: string) => `${from}?.${name}`,
      (from: string, name: string) => `${from}["${name}"]`,
      (from: string, name: string) =>
        `${from}["${name.slice(0, 3)}" + "${name.slice(3)}"]`,
      (from: string, name: string) => `${from}[["${name}"]]`,
      (from: string, name: string) => `${from}[{ toString: () => "${name}" }]`,
      (from: string, name: string) => `(({ ${name}: it }) => it)(${from})`,
      (from: string, name: string) => `(({ ["${name}"]: it }) => it)(${from})`,
    );
    await fc.assert(
      fc.property(
        fc.constantFrom(...holders),
        fc.constantFrom("constructor", "prototype", "__proto__"),
        ways,
        (from, name, way) => {
          expect(() => run(withFade(way(from, name)))).toThrow(name);
        },
      ),
      { numRuns: 300 },
    );
  });

  it("gets to nothing that runs text from any value, step by step", () => {
    const forbidden = new Set<unknown>([
      Function,
      Reflect.get(globalThis, "eval"),
      globalThis,
      Function.prototype,
      Object.prototype,
      Reflect,
      ...[async () => {}, function* () {}, async function* () {}].map(
        (func): unknown => Reflect.get(func, "constructor"),
      ),
    ]);
    const seen = new Set<unknown>();
    const waiting = holders.map((holder) => ({
      value: run(withFade(`(${holder})`)),
      left: 4,
    }));
    for (const { value, left } of waiting) {
      const isObject = typeof value === "object" && value !== null;
      if (seen.has(value) || !(isObject || isFunction(value))) continue;
      seen.add(value);
      expect(forbidden.has(value)).toBe(false);
      if (left === 0) continue;
      let holder: object | null = value;
      while (holder !== null) {
        for (const name of Object.getOwnPropertyNames(holder)) {
          if (isClosed(name) || Swizzle.test(name)) continue;
          try {
            waiting.push({ value: readFrom(value, name), left: left - 1 });
          } catch {
            // Some can only be read while a shader is made.
          }
        }
        holder = Object.getPrototypeOf(holder);
      }
    }
    expect(seen.size).toBeGreaterThan(100);
  });

  it("changes nothing that it was given", async () => {
    const given = fc.constantFrom(
      "Math",
      "std",
      "d",
      "d.vec3f",
      "Object",
      "[].map",
    );
    await fc.assert(
      fc.property(given, fc.stringMatching(/^[a-z]{1,8}$/), (from, name) => {
        for (const use of [`${from}.${name} = 1`, `delete ${from}.${name}`]) {
          expect(() => run(withFade(`(${use})`))).toThrow("can't change");
        }
      }),
      { numRuns: 50 },
    );
  });

  it("leaves shaders no way to Function either", async () => {
    const name = fc.constantFrom("constructor", "prototype", "__proto__");
    await fc.assert(
      fc.property(name, (one) => {
        const source = withFade(
          `() => { "use gpu"; const it = std.mix; return it.${one}; }`,
        );
        expect(problemOf(source)).toMatchObject({ kind: "shader" });
      }),
      { numRuns: 10 },
    );
  });
});
