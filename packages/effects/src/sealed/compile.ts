import type { EffectSource } from "../fade";
import type { Answer, Problem } from "./answer";
import { transform } from "@babel/standalone";
import * as fade from "../fade";
import { interpret } from "./interpret";
import { attempt, isRecord, messageOf, Refused } from "./refused";
import { shaderOf } from "./shader";

/**
 * Turns the TypeScript of an effect into a shader. The code of the effect is
 * read and followed here, and never becomes code of JavaScript. In Fade this is
 * in the sealed worker all the same, so that a mistake here opens nothing.
 */

const FileName = "effect.ts";
const FileInMessage = /^(?:\S*effect\.ts|unknown): /;
const PlaceInMessage = / \(\d+:\d+\)$/;

/** Babel puts the file, the place and a piece of the text in its message. */
function syntaxProblem(error: unknown): Omit<Problem, "kind"> {
  const message = messageOf(error)
    .split("\n")[0]!
    .replace(FileInMessage, "")
    .replace(PlaceInMessage, "");
  const loc = isRecord(error) ? error.loc : undefined;
  if (!isRecord(loc)) return { message };
  const { line, column } = loc;
  if (typeof line !== "number" || typeof column !== "number") {
    return { message };
  }
  return { message, line, column: column + 1 };
}

/** Without types, and as a tree instead of text. */
function programOf(source: string) {
  const { ast } = transform(source, {
    filename: FileName,
    presets: ["typescript"],
    ast: true,
    code: false,
  });
  if (!ast) throw new Error("There is no code in this");
  return ast.program;
}

const Modules = new Map<string, Readonly<Record<string, unknown>>>([
  ["fade", { ...fade }],
]);

type Pixel = EffectSource<Record<string, unknown>>["pixel"];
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
      throw shapeProblem('Write "export default defineEffect({ … })"');
    }
    const { pixel, ...rest } = effect;
    declaration = attempt("shape", () => plainOf(rest));
    if (!isPixel(pixel)) throw shapeProblem("pixel must be a function");
    const { params } = rest;
    if (!isRecord(params)) throw shapeProblem("params must hold the sliders");
    const checked: Pixel = (tools) => {
      const colorAt = attempt("failed", () => pixel(tools));
      if (forGpu.has(colorAt)) return colorAt;
      throw shapeProblem(
        'pixel must return a function that starts with "use gpu"',
      );
    };
    const code = attempt("shader", () =>
      shaderOf({ pixel: checked }, Object.keys(params)),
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
