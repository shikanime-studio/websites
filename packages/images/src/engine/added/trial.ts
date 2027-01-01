import type { TgpuRoot } from "typegpu";
import type { AddedEffect } from "./added-effect";
import { d } from "typegpu";
import { createWorkingTexture } from "../working-textures";
import { toRenderPlugin, trialsOf } from "./added-effect";

/** The sides of the picture that an effect is tried on. */
const TrialSize = 64;

/** Draws a small picture with an effect, at both ends of its sliders. */
export function tryEffect(root: TgpuRoot, effect: AddedEffect): void {
  const run = toRenderPlugin(effect).create(root);
  const size = { width: TrialSize, height: TrialSize };
  const input = createWorkingTexture(root, [TrialSize, TrialSize]);
  const output = createWorkingTexture(root, [TrialSize, TrialSize]);
  // Any picture will do to see whether it draws.
  const view = input.createView(d.texture2d(d.f32));
  for (const params of trialsOf(effect)) {
    run({
      ...{ input, output, params, scale: 1 },
      ...{ mask: () => input, people: () => input, picture: null },
      pictureOf: () => ({ ...size, view }),
      ...{ ...size, photo: size, frame: size, origin: { x: 0, y: 0 } },
    });
  }
  input.destroy();
  output.destroy();
}
