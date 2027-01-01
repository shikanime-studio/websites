import type { RenderFlag, StorageFlag, TgpuRoot, TgpuTexture } from "typegpu";
import type { SensorImage } from "../../codec/sensor/sensor";
import tgpu, { common, d } from "typegpu";
import {
  chromaAt,
  colorLayout,
  finishedAt,
  finishLayout,
  greenAt,
  sendSensor,
  sensorLayout,
} from "../passes/demosaic";
import { WorkingFormat } from "../plugin";

/** The steps of `demosaic.ts`, each drawn: WebGL has no compute shaders. */

const drawGreen = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const at = d.vec2i(position.xy);
  return d.vec4f(greenAt(at.x, at.y), 0, 0, 1);
});

const drawColor = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const crop = d.vec2i(sensorLayout.$.uniforms.crop);
  const at = d.vec2i(position.xy).add(crop);
  return d.vec4f(chromaAt(at.x, at.y), 1);
});

const drawFinished = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const at = d.vec2i(position.xy);
  return finishedAt(at.x, at.y);
});

type Fragment = typeof drawGreen;
type SensorTarget = TgpuTexture<{
  size: readonly [number, number];
  format: typeof WorkingFormat;
}> &
  RenderFlag &
  StorageFlag;

const pipelineOf = (
  root: TgpuRoot,
  fragment: Fragment,
  format: "r32float" | typeof WorkingFormat,
) =>
  root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment,
    targets: { format },
  });

/** What one step leaves for the next. */
function createSteps(root: TgpuRoot, { width, height, crop }: SensorImage) {
  const greens = root
    .createTexture({ size: [width, height], format: "r32float" })
    .$usage("sampled", "render");
  const camera = root
    .createTexture({ size: [crop.width, crop.height], format: WorkingFormat })
    .$usage("sampled", "render");
  return { greens, camera };
}

export function createGlDemosaicStage(root: TgpuRoot) {
  const green = pipelineOf(root, drawGreen, "r32float");
  const color = pipelineOf(root, drawColor, WorkingFormat);
  const finish = pipelineOf(root, drawFinished, WorkingFormat);

  /** Draw the photo into `output`, which has the size of its crop. */
  return (sensor: SensorImage, output: SensorTarget) => {
    const sent = sendSensor(root, sensor);
    const { greens, camera } = createSteps(root, sensor);
    green.with(sent.group).withColorAttachment({ view: greens }).draw(3);
    const greenView = greens.createView(d.texture2d(d.f32));
    color
      .with(sent.group)
      .with(root.createBindGroup(colorLayout, { green: greenView }))
      .withColorAttachment({ view: camera })
      .draw(3);
    const cameraView = camera.createView(d.texture2d(d.f32));
    finish
      .with(sent.group)
      .with(root.createBindGroup(finishLayout, { camera: cameraView }))
      .withColorAttachment({ view: output })
      .draw(3);
    sent.destroy();
    [greens, camera].forEach((held) => held.destroy());
  };
}
