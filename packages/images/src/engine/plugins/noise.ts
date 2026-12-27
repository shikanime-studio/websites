import type { ImageReader } from "../kernel-plugin";
import { d, std } from "typegpu";
import { luma } from "../color-math";
import { defineKernelPlugin } from "../kernel-plugin";

const Reach = 4;

/**
 * Averages a pixel with those around it that look like it, so that edges stay.
 * `settings` holds how different the brightness and the color of those may be,
 * and how far away they count.
 */
export const createNoiseKernel =
  (imageAt: ImageReader) =>
  (x: number, y: number, settings: d.v4f): d.v3f => {
    "use gpu";
    const color = imageAt(x, y);
    const bright = luma(color);
    const tint = color.sub(bright);
    // With no strength only pixels that are the same count.
    const byBright = 2 * settings.x * settings.x + 0.0000001;
    const byTint = 2 * settings.y * settings.y + 0.0000001;
    const byPlace = 2 * settings.z * settings.z;
    let brightSum = d.vec2f(0);
    let tintSum = d.vec4f(0);
    for (let dy = -Reach; dy <= Reach; dy++) {
      for (let dx = -Reach; dx <= Reach; dx++) {
        const near = std.exp(-d.f32(dx * dx + dy * dy) / byPlace);
        const other = imageAt(x + dx, y + dy);
        const otherBright = luma(other);
        const otherTint = other.sub(otherBright);
        const apart = otherBright - bright;
        const weight = near * std.exp((-apart * apart) / byBright);
        brightSum = brightSum.add(d.vec2f(otherBright * weight, weight));

        const change = otherTint.sub(tint);
        // Color never bleeds over an edge in brightness.
        const alike =
          std.exp(-std.dot(change, change) / byTint) *
          std.exp((-apart * apart) / 0.02);
        const tintWeight = near * alike;
        tintSum = tintSum.add(d.vec4f(otherTint.mul(tintWeight), tintWeight));
      }
    }
    return tintSum.xyz.div(tintSum.w).add(brightSum.x / brightSum.y);
  };

export const noise = defineKernelPlugin({
  id: "noise",
  label: "Noise reduction",
  icon: "waves",
  stage: "detail",
  hint: "Judge this at 100%. A photo that is scaled down hides fine detail.",
  params: {
    brightness: {
      label: "Brightness noise",
      ...{ default: 0, min: 0, max: 1, step: 0.01 },
    },
    color: { label: "Color noise", default: 0, min: 0, max: 1, step: 0.01 },
  },
  settings: ({ brightness, color }, scale) =>
    d.vec4f(brightness * 0.15, color * 0.3, Math.max(0.1, 2 * scale), 0),
  reach: Reach,
  createKernel: createNoiseKernel,
});
