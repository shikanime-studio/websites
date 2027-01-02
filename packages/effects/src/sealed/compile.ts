import type { Answer, Problem } from "./answer";
import type {
  ColorPixel,
  CurvesNamed,
  Drawn,
  PassPixel,
  PhotoPixel,
} from "./shader";
import { Record } from "effect";
import * as fade from "../fade";
import { interpret } from "./interpret";
import { plainOf } from "./plain";
import { programOf } from "./program";
import { attempt, isRecord, messageOf, problemFrom, Refused } from "./refused";
import { colorsOf, shaderOf } from "./shader";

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
const isColorPixel = (value: unknown): value is ColorPixel =>
  typeof value === "function";
const isPassPixel = (value: unknown): value is PassPixel =>
  typeof value === "function";

const shapeProblem = (message: string) =>
  new Refused({ kind: "shape", message });

/** What the code of a plugin exports, once all of it was followed. */
export function exportedBy(source: string) {
  const program = attempt("syntax", () => programOf(source), syntaxProblem);
  return attempt("failed", () => interpret(program, { modules: Modules }));
}

/** The effect that a plugin exports, and not one of its actions. */
function effectOf(exported: unknown) {
  if (!isRecord(exported)) {
    throw shapeProblem('Write "export default PhotoEffect.make({ … })"');
  }
  if ("run" in exported) {
    throw shapeProblem("This is an action, which draws nothing");
  }
  return exported;
}

const Axes = ["tone", "saturation", "hue"] as const;

/** The curves, with what goes along each: the shader needs no more of them. */
function curvesIn(curves: unknown): CurvesNamed {
  if (!isRecord(curves)) throw shapeProblem("curves must hold the curves");
  return Record.map(curves, (curve, name) => {
    const along = isRecord(curve) ? curve.axis : undefined;
    const axis = Axes.find((one) => one === along);
    if (axis) return { axis };
    throw shapeProblem(
      `The axis of the curve "${name}" must be one of ${Axes.join(", ")}`,
    );
  });
}

/** The names that the shaders of an effect can use, and its passes. */
function partsOf({
  sliders,
  passes = {},
  pictures = {},
  curves = {},
}: Readonly<Record<string, unknown>>) {
  if (!isRecord(sliders)) throw shapeProblem("sliders must hold the sliders");
  if (!isRecord(passes)) throw shapeProblem("passes must hold the passes");
  if (!isRecord(pictures)) {
    throw shapeProblem("pictures must hold the pictures");
  }
  return {
    passes,
    named: {
      curves: curvesIn(curves),
      sliders: Object.keys(sliders),
      passes: Object.keys(passes),
      pictures: Object.keys(pictures),
    },
  };
}

/** The same `pixel`, but it can only answer with a function for the GPU. */
const checkedBy =
  (forGpu: WeakSet<object>) =>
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

/** The shaders of an effect: one for each pass, and the one for the photo. */
function shadersOf(
  pixel: unknown,
  { passes, named }: ReturnType<typeof partsOf>,
  forGpu: WeakSet<object>,
) {
  if (Object.keys(named.curves).length > 0) {
    throw shapeProblem("Only an effect of colors has curves");
  }
  const checked = checkedBy(forGpu);
  const draw = (drawn: Drawn) =>
    attempt("shader", () => shaderOf(drawn, named));
  const made = Object.entries(passes).map(([name, pass]) => {
    const called = `pixel of the pass "${name}"`;
    const pixel = isRecord(pass) ? pass.pixel : undefined;
    if (!isPassPixel(pixel)) {
      throw shapeProblem(`${called} must be a function`);
    }
    return { name, ...draw({ kind: "pass", pixel: checked(called, pixel) }) };
  });
  if (!isPhotoPixel(pixel)) throw shapeProblem("pixel must be a function");
  const photo = draw({ kind: "photo", pixel: checked("pixel", pixel) });
  return { photo, passes: made };
}

/** The shaders of an effect that makes each color from that color alone. */
function colorShadersOf(
  color: unknown,
  { named }: ReturnType<typeof partsOf>,
  forGpu: WeakSet<object>,
) {
  if (!isColorPixel(color)) throw shapeProblem("color must be a function");
  if (named.passes.length + named.pictures.length > 0) {
    throw shapeProblem("An effect of colors has no passes and no pictures");
  }
  const checked = checkedBy(forGpu)("color", color);
  return attempt("shader", () => ({
    ...shaderOf({ kind: "color", color: checked }, named),
    colors: colorsOf(checked, named),
  }));
}

export function compile(source: string): Answer {
  let declaration: unknown;
  try {
    const { exported, forGpu } = exportedBy(source);
    const { pixel, color, ...rest } = effectOf(exported);
    declaration = attempt("shape", () => plainOf(rest));
    if (color !== undefined) {
      const made = colorShadersOf(color, partsOf(rest), forGpu);
      return { declaration, code: made.code, colors: made.colors };
    }
    const { photo, passes } = shadersOf(pixel, partsOf(rest), forGpu);
    const { code, reads } = photo;
    return passes.length === 0
      ? { declaration, code }
      : { declaration, code, reads, passes };
  } catch (error) {
    return { declaration, problem: problemFrom(error) };
  }
}
