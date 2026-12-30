import type { PhotoEffect } from "../photo-effect";
import type { Answer, Problem } from "./answer";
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

type Pixel = PhotoEffect<string>["pixel"];
const isPixel = (value: unknown): value is Pixel => typeof value === "function";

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
    if (!isPixel(pixel)) throw shapeProblem("pixel must be a function");
    const { sliders } = rest;
    if (!isRecord(sliders)) throw shapeProblem("sliders must hold the sliders");
    const checked: Pixel = (tools) => {
      const colorAt = attempt("failed", () => pixel(tools));
      if (forGpu.has(colorAt)) return colorAt;
      throw shapeProblem(
        'pixel must return a function that starts with "use gpu"',
      );
    };
    const code = attempt("shader", () =>
      shaderOf({ pixel: checked }, Object.keys(sliders)),
    );
    return { declaration, code };
  } catch (error) {
    const problem: Problem =
      error instanceof Refused
        ? error.problem
        : { kind: "failed", message: messageOf(error) };
    return { declaration, problem };
  }
}
