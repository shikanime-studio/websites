import type { ImageReader } from "../kernel-plugin";
import { d, std } from "typegpu";
import { luma } from "../color-math";
import { defineKernelPlugin } from "../kernel-plugin";

/** Pixels on each side: twice the largest radius. */
export const SharpenReach = 5;

/**
 * Takes a pixel further from the brightness around it. `settings` holds the
 * strength, the radius, and how different a pixel must be to count.
 */
export const createSharpenKernel =
  (imageAt: ImageReader) =>
  (x: number, y: number, settings: d.v4f): d.v3f => {
    "use gpu";
    const color = imageAt(x, y);
    const spread = 2 * settings.y * settings.y;
    let sum = d.f32(0);
    let weights = d.f32(0);
    for (let dy = -SharpenReach; dy <= SharpenReach; dy++) {
      for (let dx = -SharpenReach; dx <= SharpenReach; dx++) {
        const weight = std.exp(-d.f32(dx * dx + dy * dy) / spread);
        sum += luma(imageAt(x + dx, y + dy)) * weight;
        weights += weight;
      }
    }
    const detail = luma(color) - sum / weights;
    // Noise in a smooth sky differs little, an edge a lot.
    const counts = std.smoothstep(
      0,
      std.max(settings.z, 0.00001),
      std.abs(detail),
    );
    return color.add(detail * settings.x * counts);
  };

/** An unsharp mask on brightness, so that it adds no color to edges. */
export const sharpen = defineKernelPlugin({
  id: "sharpen",
  label: "Sharpening",
  icon: "triangle",
  stage: "detail",
  hint: "Judge this at 100%. A photo that is scaled down hides fine detail.",
  params: {
    amount: { label: "Sharpening", default: 0, min: 0, max: 1, step: 0.01 },
    radius: { label: "Radius", default: 1, min: 0.5, max: 2.5, step: 0.1 },
    masking: { label: "Edges only", default: 0, min: 0, max: 1, step: 0.01 },
  },
  settings: ({ amount, radius, masking }, scale) =>
    d.vec4f(amount * 2, Math.max(0.1, radius * scale), masking * 0.1, 0),
  reach: SharpenReach,
  createKernel: createSharpenKernel,
});
