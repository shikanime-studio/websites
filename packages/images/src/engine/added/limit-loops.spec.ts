import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  limitLoops,
  MostRounds,
  RoundsName,
  withoutComments,
} from "./limit-loops";

/** Statements of WGSL, as what they are in the end and as someone writes them. */
type Statement =
  | { readonly kind: "step" }
  | {
      readonly kind: "for" | "loop" | "while" | "if";
      readonly body: Statement[];
    };

const { statements } = fc.letrec<{
  statement: Statement;
  statements: Statement[];
}>((tie) => ({
  statements: fc.array(tie("statement"), { maxLength: 3 }),
  statement: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    fc.constant({ kind: "step" } as const),
    fc.record({
      kind: fc.constantFrom("for", "loop", "while", "if"),
      body: tie("statements"),
    }),
  ),
}));

/** Comments that look like code, one of them with another in it. */
const gap = fc.constantFrom(
  " ",
  "\n",
  "/* for { */",
  "/* a /* loop { */ } */",
  "// while {\n",
);

/** Another one every time, from the first again after the last. */
const gapsIn = (gaps: readonly string[]) => {
  let next = 0;
  return () => gaps[next++ % gaps.length]!;
};
const gaps = fc.array(gap, { minLength: 1 }).map(gapsIn);

const heads = {
  for: "for (var i = 0; i < 9; i++)",
  loop: "loop",
  while: "while (true)",
  if: "if (forward > whiles)",
};

function write(all: readonly Statement[], space: () => string): string {
  return all
    .map((one) =>
      one.kind === "step"
        ? `x += 1;${space()}`
        : `${heads[one.kind]}${space()}{${space()}${write(one.body, space)}}`,
    )
    .join(space());
}

const loopsIn = (all: readonly Statement[]): number =>
  all.reduce(
    (sum, one) =>
      one.kind === "step"
        ? sum
        : sum + Number(one.kind !== "if") + loopsIn(one.body),
    0,
  );

const guardOf = (most: number) =>
  `${RoundsName} += 1u; if (${RoundsName} > ${most}u) { break; }`;
const squeezed = (code: string) => code.replaceAll(/\s+/g, "");

describe("limitLoops", () => {
  const most = fc.option(fc.integer({ min: 1, max: MostRounds }), {
    nil: undefined,
  });

  it("puts one guard first in every loop, and changes nothing else", async () => {
    await fc.assert(
      fc.property(statements, gaps, most, (all, space, most) => {
        const code = write(all, space);
        const guard = guardOf(most ?? MostRounds);
        const limited = limitLoops(code, most);
        const [declared, ...parts] = limited.split("\n");
        expect(declared).toBe(`var<private> ${RoundsName}: u32;`);
        const body = parts.join("\n");
        const pieces = body.split(guard);
        expect(pieces).toHaveLength(loopsIn(all) + 1);
        for (const before of pieces.slice(0, -1)) {
          expect(before).toMatch(
            /(?:for \([^{]*\)|loop|while \(true\))\s*\{ $/,
          );
        }
        expect(squeezed(pieces.join(""))).toBe(squeezed(withoutComments(code)));
      }),
    );
  });
});

describe("withoutComments", () => {
  it("leaves only the code", async () => {
    await fc.assert(
      fc.property(statements, gaps, (all, space) => {
        expect(squeezed(withoutComments(write(all, space)))).toBe(
          squeezed(write(all, () => " ")),
        );
      }),
    );
  });
});
