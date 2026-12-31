import type { Answer, Problem } from "./answer";
import type { Drawn, PassPixel, PhotoPixel } from "./shader";
import * as fade from "../fade";
import { interpret } from "./interpret";
import { programOf } from "./program";
import { attempt, isRecord, messageOf, Refused } from "./refused";
import { shaderOf } from "./shader";

/**
 * Turns the TypeScript of an effect into a shader. The code of the effect is
 * read and followed here, and never becomes code of JavaScript. In Fade this is
 * in the sealed worker all the same, so that a mistake here opens nothing.
 */

const PlaceInMessage = / \(\d+:\d+\)$/;

/** Babel puts the place in its message too. */
function syntaxProblem(error: unknown): Omit<Problem, "kind"> {
  const message = messageOf(error).replace(PlaceInMessage, "");
  const loc = isRecord(error) ? error.loc : undefined;
  if (!isRecord(loc)) return { message };
  const { line, column } = loc;
  if (typeof line !== "number" || typeof column !== "number") {
    return { message };
  }
  return { message, line, column: column + 1 };
}

const Modules = new Map<string, Readonly<Record<string, unknown>>>([
  ["fade", { ...fade }],
]);

const isPhotoPixel = (value: unknown): value is PhotoPixel =>
  typeof value === "function";
const isPassPixel = (value: unknown): value is PassPixel =>
  typeof value === "function";

const shapeProblem = (message: string) =>
  new Refused({ kind: "shape", message });

/** Only what can be sent on as text. */
const plainOf = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value) ?? "null");

export function compile(source: string): Answer {
  let declaration: unknown;
  try {
    const program = attempt("syntax", () => programOf(source), syntaxProblem);
    const { exported: effect, forGpu } = attempt("failed", () =>
      interpret(program, { modules: Modules }),
    );
    if (!isRecord(effect)) {
      throw shapeProblem('Write "export default PhotoEffect.make({ … })"');
    }
    const { pixel, ...rest } = effect;
    declaration = attempt("shape", () => plainOf(rest));
    const { sliders, passes = {} } = rest;
    if (!isRecord(sliders)) throw shapeProblem("sliders must hold the sliders");
    if (!isRecord(passes)) throw shapeProblem("passes must hold the passes");
    const named = {
      sliders: Object.keys(sliders),
      passes: Object.keys(passes),
    };
    /** The same, but it can only answer with a function for the GPU. */
    const checked =
      <Tools, DrawAt extends object>(
        called: string,
        pixel: (tools: Tools) => DrawAt,
      ) =>
      (tools: Tools): DrawAt => {
        const drawAt = attempt("failed", () => pixel(tools));
        if (forGpu.has(drawAt)) return drawAt;
        throw shapeProblem(
          `${called} must return a function that starts with "use gpu"`,
        );
      };
    const draw = (drawn: Drawn) =>
      attempt("shader", () => shaderOf(drawn, named));
    const made = Object.entries(passes).map(([name, pass]) => {
      const called = `pixel of the pass "${name}"`;
      const pixel = isRecord(pass) ? pass.pixel : undefined;
      if (!isPassPixel(pixel)) {
        throw shapeProblem(`${called} must be a function`);
      }
      return {
        name,
        ...draw({ kind: "pass", pixel: checked(called, pixel) }),
      };
    });
    if (!isPhotoPixel(pixel)) throw shapeProblem("pixel must be a function");
    const { code, reads } = draw({
      kind: "photo",
      pixel: checked("pixel", pixel),
    });
    return made.length === 0
      ? { declaration, code }
      : { declaration, code, reads, passes: made };
  } catch (error) {
    const problem: Problem =
      error instanceof Refused
        ? error.problem
        : { kind: "failed", message: messageOf(error) };
    return { declaration, problem };
  }
}
