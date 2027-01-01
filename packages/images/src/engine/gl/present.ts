import type { TgpuRoot } from "typegpu";
import type { Area } from "../part";
import type { WorkingTexture } from "../plugin";
import { common, d } from "typegpu";
import { outputLayout, present } from "../passes/present";
import { takeBitmap } from "./reading";

/** The last step of a drawing for the screen, with WebGL. */

type Sides = Pick<Area, "width" | "height">;

const createShown = (root: TgpuRoot, { width, height }: Sides) =>
  root
    .createTexture({ size: [width, height], format: "rgba8unorm" })
    .$usage("render");

/** What a drawing shows, as a bitmap of the part that was asked for. */
export function createGlPresentStage(root: TgpuRoot) {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: present,
    targets: { format: "rgba8unorm" },
  });
  const start = root.createBuffer(d.vec2u).$usage("uniform");
  let last: (Sides & { texture: ReturnType<typeof createShown> }) | undefined;
  /** The one of the last frame, if this is as large. */
  const textureFor = ({ width, height }: Sides) => {
    if (last?.width === width && last.height === height) return last.texture;
    last?.texture.destroy();
    const texture = createShown(root, { width, height });
    last = { width, height, texture };
    return texture;
  };
  return (image: WorkingTexture, drawn: Area, shown: Area): ImageBitmap => {
    start.write(d.vec2u(shown.left - drawn.left, shown.top - drawn.top));
    const texture = textureFor(shown);
    const view = image.createView(d.texture2d(d.f32));
    pipeline
      .with(root.createBindGroup(outputLayout, { start, image: view }))
      .withColorAttachment({ view: texture })
      .draw(3);
    return takeBitmap(root, { ...shown, texture });
  };
}
