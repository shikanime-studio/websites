import halftone from "../examples/halftone.ts?raw";

/**
 * How an effect is written, for a model that writes one. It is short, as a small
 * model has little room, and in English, as models know that best.
 */

/** Functions of shaders that effects are made with, all in `std`. */
export const ShaderFunctions = [
  ...["abs", "atan2", "ceil", "clamp", "cos", "distance", "dot", "exp"],
  ...["floor", "fract", "length", "max", "min", "mix", "normalize", "pow"],
  ...["round", "saturate", "sin", "smoothstep", "sqrt", "step"],
] as const;

export const EffectWriting = [
  'An effect is one TypeScript file. It imports only from "fade", and its default export is PhotoEffect.make({…}).',
  "The function of `pixel` runs for each pixel on the graphics card. It gets `at`, a place in pixels, and gives a color as d.vec3f, from 0 to 1.",
  '- Its first line is "use gpu"; and so is that of any function it calls.',
  "- `read(at)` is the photo at a place. `brightness(color)` is from 0 to 1. `sliders.name` is a number. `drawing.unit` is a thousandth of the longest side of the photo, in pixels: measure distances in it.",
  "- Numbers use + - * /. Vectors use methods: a.add(b), a.sub(b), a.mul(b), a.div(b), where b is a vector or a number.",
  `- Of std there are ${ShaderFunctions.join(", ")}. mix, max, min and clamp take the same kind of value for all they get, and mix can have a number last.`,
  "- Loops have a fixed, small number of rounds. There is no Math.random, class, async or regular expression.",
  "Sliders are Slider.make({ label, default, min, max, step }). With all of them at their default the photo stays as it is: at least one, such as a strength, starts at 0.",
  "`guide` says how to use the effect, in a few short paragraphs of plain text, one a line, and names its sliders. People read it behind the question mark of the effect.",
  "`reach` says how far from its own place a pixel reads, in drawing.unit: a number, or the name of a slider. It is 0 when it only reads at `at`.",
  "An effect that has `pictures` draws with pictures of the person: `pictures.name(at)` is one at a place, as d.vec4f. Keep their ids as they are, and never make one up.",
  "This is a whole effect:",
  halftone,
].join("\n");
