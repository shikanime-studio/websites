import type { ColorPlugin } from "../plugin";
import type { AddedEffect } from "./added-effect";
import tgpu, { d } from "typegpu";
import { defineColorPlugin, PointSchema } from "../plugin";
import { levelTable } from "../plugins/level-curve";
import { saidBy } from "./added-effect";
import { curvesAsControls } from "./effect-curves";
import {
  ColorsMain,
  ColorsSchemaOf,
  paramInShader,
  paramsInShader,
} from "./effect-layout";
import { withoutComments } from "./limit-loops";

/**
 * An effect that makes each color from that color alone is drawn together with
 * all others like it, in one go. Its shader is then a part of a larger one.
 */

/** What has a name in all of a shader: each starts a line, as it was made. */
const Named =
  /^(?:fn|struct|alias|const|override|var(?:<[^>]*>)?) ([\p{L}_][\p{L}\p{N}_]*)/gmu;

const inText = (names: readonly string[]) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}_.])(?:${names.join("|")})(?![\\p{L}\\p{N}_])`,
    "gu",
  );

/** The same shader, all of whose names start with this. */
export function namedApart(code: string, start: string): string {
  const plain = withoutComments(code);
  const names = Array.from(plain.matchAll(Named), ([, name]) => name!);
  if (names.length === 0) return plain;
  return plain.replace(inText(names), (name) => start + name);
}

/** Nothing of the engine starts like this, and no id has such a line. */
const startOf = (id: string) => `own_${id}_`;

/**
 * An effect of colors, to be drawn together with the others. Its shader is not
 * tried or limited, so this is only for those that Fade comes with.
 */
export function toColorPlugin(effect: AddedEffect): ColorPlugin {
  const { declaration, colors } = effect;
  if (colors === undefined) {
    throw new Error(`${declaration.id} is not an effect of colors`);
  }
  const names = Object.keys(declaration.sliders);
  const curves = curvesAsControls(declaration.curves ?? {});
  const hasCurves = curves.length > 0;
  const ValuesSchema = ColorsSchemaOf(names, hasCurves);
  const start = startOf(declaration.id);
  const given = [
    ...names.map((name) => `values.${paramInShader(name)}`),
    ...(hasCurves ? ["values.levels"] : []),
  ];
  const inPlace = ["color", "at.inFrame", ...given].join(", ");
  const apply = tgpu
    .fn(
      [d.vec3f, ValuesSchema, PointSchema],
      d.vec3f,
    )(
      // All that it calls comes where it is named, and leaves nothing there.
      `(color, values, at) { shader return ${start}${ColorsMain}(${inPlace}); }`,
    )
    .$uses({ shader: tgpu["~unstable"].declare(namedApart(colors, start)) });
  return defineColorPlugin({
    ...saidBy(declaration),
    prepared: {
      schema: ValuesSchema,
      from: (values) => ({
        ...paramsInShader(names, values),
        ...(hasCurves && { levels: levelTable(curves, values) }),
      }),
    },
    apply,
  });
}
