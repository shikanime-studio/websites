import type { EffectSource } from "../fade";
import {
  effectLayoutOf,
  EffectTile,
  paramInShader,
} from "@shikanime-studio/images/effect-layout";
import tgpu, { d, std } from "typegpu";

type AnyEffect = Pick<EffectSource<Record<string, unknown>>, "pixel">;

/** As the engine weighs them. */
const Weights = d.vec3f(0.2126, 0.7152, 0.0722);

export const brightness = (color: d.v3f): number => {
  "use gpu";
  return std.dot(color, Weights);
};

/** The shader that draws an effect, in WGSL. */
export function shaderOf(
  { pixel }: AnyEffect,
  sliders: readonly string[],
): string {
  const layout = effectLayoutOf(sliders);

  const read = (at: d.v2f): d.v3f => {
    "use gpu";
    const last = d.vec2i(std.textureDimensions(layout.$.source)).sub(1);
    const place = d.vec2i(std.floor(at.sub(layout.$.drawing.origin)));
    const inside = std.clamp(place, d.vec2i(0), last);
    return std.textureLoad(layout.$.source, inside, 0).xyz;
  };

  // Only a shader that is being made has them, so they are asked for late.
  const params = Object.defineProperties(
    {},
    Object.fromEntries(
      sliders.map((name) => [
        name,
        { enumerable: true, get: () => layout.$.params[paramInShader(name)] },
      ]),
    ),
  );
  const drawing = {
    get size() {
      return layout.$.drawing.size;
    },
    get unit() {
      return layout.$.drawing.unit;
    },
  };
  const colorAt = pixel({ params, drawing, read, brightness });

  const main = tgpu.computeFn({
    workgroupSize: [EffectTile, EffectTile],
    in: { id: d.builtin.globalInvocationId },
  })(({ id }) => {
    "use gpu";
    const size = std.textureDimensions(layout.$.target);
    if (id.x >= size.x || id.y >= size.y) {
      return;
    }
    const at = d.vec2f(id.xy).add(0.5).add(layout.$.drawing.origin);
    const alpha = std.textureLoad(layout.$.source, id.xy, 0).w;
    const color = std.max(colorAt(at), d.vec3f(0));
    std.textureStore(layout.$.target, id.xy, d.vec4f(color, alpha));
  });
  return tgpu.resolve([main]);
}
